import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ChatMedium,
  ChatMode,
  ClientToServerMessage,
  ReportCategory,
  ServerToClientMessage,
} from './src/types/chat.ts';
import { moderateMessage } from './src/server/moderation.ts';
import {
  BanManager,
  ComplianceEvidenceStore,
  FloodRateLimiter,
  computeRetainUntilIso,
  getGrievanceSlaHours,
  hashIdentifier,
  type EphemeralTranscriptEntry,
  type EvidenceReportRecord,
  type GrievanceTicketRecord,
} from './src/server/safety.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientRecord {
  id: string;
  ws: WebSocket;
  roomId: string | null;
  ipHash: string;
  fingerprintHash: string;
  userAgent: string;
  isAlive: boolean;
}

interface WaitingEntry {
  clientId: string;
  mode: ChatMode;
  medium: ChatMedium;
  interests: string[];
  collegeDomain?: string;
  joinedAt: number;
  allowAnyFallback: boolean;
  shadowbanned: boolean;
  fallbackTimer?: ReturnType<typeof setTimeout>;
}

interface RoomRecord {
  id: string;
  mode: ChatMode;
  medium: ChatMedium;
  peers: [string, string];
  sharedInterests: string[];
  createdAt: number;
  // Ephemeral in-RAM transcript buffer; wiped immediately on normal close unless reported
  ephemeralTranscript: EphemeralTranscriptEntry[];
}

interface FeedbackItem {
  id: string;
  category: string;
  message: string;
  createdAt: number;
}

const PORT = Number(process.env.PORT || 3000);
const INTEREST_FALLBACK_DELAY_MS = 7000; // 7s automatic fallback to random pairing
const HEARTBEAT_INTERVAL_MS = 15000; // Detect silent network drops / tab closes quickly
const MAX_ROOM_TRANSCRIPT_ENTRIES = 200;

const IP_HASH_SALT =
  process.env.IP_HASH_SALT && process.env.IP_HASH_SALT.length >= 16
    ? process.env.IP_HASH_SALT
    : crypto.randomBytes(32).toString('hex');

const clients = new Map<string, ClientRecord>();
const waitingQueue = new Map<string, WaitingEntry>();
const rooms = new Map<string, RoomRecord>();
const feedbackLog: FeedbackItem[] = [];

const messageRateLimiter = new FloodRateLimiter(6, 5000, 4000); // max 6 msgs / 5s, 4s cooldown
const queueRateLimiter = new FloodRateLimiter(8, 10000, 5000); // max 8 queue joins / 10s
const grievanceRateLimiter = new FloodRateLimiter(5, 60_000, 60_000); // max 5 tickets / min per IP
const banManager = new BanManager();
const evidenceStore = new ComplianceEvidenceStore();

function extractClientIp(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function sendToClient(clientId: string, payload: ServerToClientMessage): void {
  const client = clients.get(clientId);
  if (!client || client.ws.readyState !== WebSocket.OPEN) return;
  client.ws.send(JSON.stringify(payload));
}

function broadcastOnlineCount(): void {
  const count = clients.size;
  const payload = JSON.stringify({ type: 'online_count', count } satisfies ServerToClientMessage);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function normalizeInterests(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().toLowerCase().slice(0, 32);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      cleaned.push(tag);
    }
    if (cleaned.length >= 15) break;
  }
  return cleaned;
}

function getSharedInterests(a: string[], b: string[]): string[] {
  if (a.length === 0 || b.length === 0) return [];
  const setB = new Set(b);
  return a.filter((tag) => setB.has(tag));
}

function removeFromQueue(clientId: string): void {
  const entry = waitingQueue.get(clientId);
  if (entry) {
    if (entry.fallbackTimer) {
      clearTimeout(entry.fallbackTimer);
    }
    waitingQueue.delete(clientId);
  }
}

function leaveCurrentRoom(clientId: string, reason: 'left' | 'disconnect' | 'reported'): void {
  const client = clients.get(clientId);
  if (!client || !client.roomId) return;

  const room = rooms.get(client.roomId);
  client.roomId = null;
  if (!room) return;

  const peerId = room.peers[0] === clientId ? room.peers[1] : room.peers[0];

  // Wipe ephemeral transcript immediately from RAM (un-reported chats are never persisted)
  room.ephemeralTranscript.length = 0;
  rooms.delete(room.id);

  const peer = clients.get(peerId);
  if (peer) {
    if (peer.roomId === room.id) {
      peer.roomId = null;
    }
    sendToClient(peerId, {
      type: 'peer_disconnected',
      roomId: room.id,
      reason,
    });
  }
}

function enforceActiveBanIfNeeded(client: ClientRecord): boolean {
  const activeBan = banManager.getActiveBan(client.ipHash, client.fingerprintHash);
  if (activeBan && (activeBan.status === 'temp_banned' || activeBan.status === 'perm_banned')) {
    sendToClient(client.id, {
      type: 'banned',
      banType: activeBan.status,
      reason: activeBan.reason,
      expiresAt: activeBan.expiresAt ? new Date(activeBan.expiresAt).toISOString() : null,
    });
    return true;
  }
  return false;
}

function tryMatch(clientId: string): boolean {
  const self = waitingQueue.get(clientId);
  const selfClient = clients.get(clientId);
  if (!self || !selfClient) return false;

  let bestInterestCandidate: { entry: WaitingEntry; shared: string[] } | null = null;
  let bestRandomCandidate: WaitingEntry | null = null;

  for (const candidate of waitingQueue.values()) {
    if (candidate.clientId === clientId) continue;
    if (candidate.mode !== self.mode || candidate.medium !== self.medium) continue;

    // Shadowban isolation: shadowbanned users only match with other shadowbanned users
    if (candidate.shadowbanned !== self.shadowbanned) continue;

    const candidateClient = clients.get(candidate.clientId);
    if (!candidateClient) continue;

    // Never re-match users who have reported/blocked each other
    if (
      banManager.isPairBlocked(selfClient.ipHash, candidateClient.ipHash) ||
      banManager.isPairBlocked(selfClient.fingerprintHash, candidateClient.fingerprintHash)
    ) {
      continue;
    }

    const shared = getSharedInterests(self.interests, candidate.interests);
    if (shared.length > 0) {
      if (
        !bestInterestCandidate ||
        shared.length > bestInterestCandidate.shared.length ||
        (shared.length === bestInterestCandidate.shared.length &&
          candidate.joinedAt < bestInterestCandidate.entry.joinedAt)
      ) {
        bestInterestCandidate = { entry: candidate, shared };
      }
      continue;
    }

    const selfCanRandom = self.interests.length === 0 || self.allowAnyFallback;
    const candidateCanRandom = candidate.interests.length === 0 || candidate.allowAnyFallback;

    if (selfCanRandom && candidateCanRandom) {
      if (!bestRandomCandidate || candidate.joinedAt < bestRandomCandidate.joinedAt) {
        bestRandomCandidate = candidate;
      }
    }
  }

  const chosen = bestInterestCandidate?.entry ?? bestRandomCandidate;
  if (!chosen) return false;

  const sharedInterests = bestInterestCandidate?.shared ?? [];
  const roomId = crypto.randomUUID();

  removeFromQueue(self.clientId);
  removeFromQueue(chosen.clientId);

  const chosenClient = clients.get(chosen.clientId);
  if (!chosenClient) return false;

  selfClient.roomId = roomId;
  chosenClient.roomId = roomId;

  const room: RoomRecord = {
    id: roomId,
    mode: self.mode,
    medium: self.medium,
    peers: [chosen.clientId, self.clientId],
    sharedInterests,
    createdAt: Date.now(),
    ephemeralTranscript: [],
  };
  rooms.set(roomId, room);

  sendToClient(chosen.clientId, {
    type: 'matched',
    roomId,
    mode: room.mode,
    medium: room.medium,
    sharedInterests,
    initiator: true,
    collegeDomain: self.collegeDomain || chosen.collegeDomain,
  });

  sendToClient(self.clientId, {
    type: 'matched',
    roomId,
    mode: room.mode,
    medium: room.medium,
    sharedInterests,
    initiator: false,
    collegeDomain: chosen.collegeDomain || self.collegeDomain,
  });

  return true;
}

function getPeerId(roomId: string, senderId: string): string | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.peers[0] === senderId) return room.peers[1];
  if (room.peers[1] === senderId) return room.peers[0];
  return null;
}

function getReportWeight(category: ReportCategory): number {
  switch (category) {
    case 'underage_user':
      return 5; // Immediate permanent block pending review (child safety zero-tolerance)
    case 'nudity_explicit':
      return 2;
    case 'abuse_harassment':
      return 2;
    case 'spam_bot':
    default:
      return 1;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      onlineCount: clients.size,
      activeRooms: rooms.size,
      waitingCount: waitingQueue.size,
    });
  });

  app.post('/api/feedback', (req, res) => {
    const category =
      typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'general';
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!message) {
      res.status(400).json({ ok: false, error: 'Feedback message is required.' });
      return;
    }
    feedbackLog.push({
      id: crypto.randomUUID(),
      category: category || 'general',
      message,
      createdAt: Date.now(),
    });
    if (feedbackLog.length > 200) feedbackLog.shift();
    res.json({ ok: true });
  });

  // India IT Rules, 2021 Rule 3(2) Grievance Officer Intake Endpoint
  app.post('/api/grievance', async (req, res) => {
    const ipHash = hashIdentifier(extractClientIp(req), IP_HASH_SALT);
    const limit = grievanceRateLimiter.check(ipHash);
    if (!limit.allowed) {
      res.status(429).json({
        ok: false,
        error: 'Too many submissions. Please wait a minute before trying again.',
      });
      return;
    }

    const validCategories: GrievanceTicketRecord['category'][] = [
      'non_consensual_intimate',
      'impersonation',
      'csam_minor_safety',
      'harassment_defamation',
      'privacy_data',
      'other',
    ];

    const complainantName =
      typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const complainantEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const category = validCategories.includes(req.body?.category)
      ? (req.body.category as GrievanceTicketRecord['category'])
      : 'other';
    const referenceId =
      typeof req.body?.referenceId === 'string' ? req.body.referenceId.trim().slice(0, 80) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 3000) : '';

    if (!complainantName || !complainantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(complainantEmail)) {
      res.status(400).json({ ok: false, error: 'A valid name and email address are required.' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({
        ok: false,
        error: 'Please provide at least 15 characters describing the incident or takedown request.',
      });
      return;
    }

    const nowMs = Date.now();
    const ticketId = `GRV-${new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
    const slaHours = getGrievanceSlaHours(category);

    const record: GrievanceTicketRecord = {
      ticketId,
      complainantName,
      complainantEmail,
      category,
      referenceId: referenceId || undefined,
      description,
      slaHours,
      submittedIpHash: ipHash,
      createdAt: new Date(nowMs).toISOString(),
      retainUntil: computeRetainUntilIso(nowMs),
    };

    try {
      await evidenceStore.saveGrievance(record);
      res.json({
        ok: true,
        ticketId: record.ticketId,
        slaHours: record.slaHours,
        acknowledgedAt: record.createdAt,
        retainUntil: record.retainUntil,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to record grievance ticket.' });
    }
  });

  const isProduction =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));

  if (isProduction) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

  // Heartbeat loop to immediately drop zombie/disconnected sockets
  const heartbeatInterval = setInterval(() => {
    for (const [id, client] of clients.entries()) {
      if (!client.isAlive) {
        removeFromQueue(id);
        leaveCurrentRoom(id, 'disconnect');
        clients.delete(id);
        client.ws.terminate();
        broadcastOnlineCount();
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        // Terminated on next sweep
      }
    }
  }, HEARTBEAT_INTERVAL_MS);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws, req) => {
    const clientId = crypto.randomUUID();
    const rawIp = extractClientIp(req);
    const ipHash = hashIdentifier(rawIp, IP_HASH_SALT);
    const userAgent =
      typeof req.headers['user-agent'] === 'string'
        ? req.headers['user-agent'].slice(0, 240)
        : 'unknown';
    const defaultFpHash = hashIdentifier(`${rawIp}:${userAgent}`, IP_HASH_SALT);

    const clientRecord: ClientRecord = {
      id: clientId,
      ws,
      roomId: null,
      ipHash,
      fingerprintHash: defaultFpHash,
      userAgent,
      isAlive: true,
    };
    clients.set(clientId, clientRecord);

    ws.on('pong', () => {
      clientRecord.isAlive = true;
    });

    sendToClient(clientId, {
      type: 'welcome',
      clientId,
      onlineCount: clients.size,
    });
    broadcastOnlineCount();

    // Check existing IP ban immediately
    enforceActiveBanIfNeeded(clientRecord);

    ws.on('message', async (rawData) => {
      clientRecord.isAlive = true;
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(rawData.toString()) as ClientToServerMessage;
      } catch {
        sendToClient(clientId, { type: 'error', message: 'Invalid JSON payload.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'hello': {
          if (typeof msg.fingerprint === 'string' && msg.fingerprint.trim().length >= 8) {
            clientRecord.fingerprintHash = hashIdentifier(
              msg.fingerprint.trim().slice(0, 128),
              IP_HASH_SALT
            );
            enforceActiveBanIfNeeded(clientRecord);
          }
          break;
        }

        case 'join_queue': {
          if (typeof msg.fingerprint === 'string' && msg.fingerprint.trim().length >= 8) {
            clientRecord.fingerprintHash = hashIdentifier(
              msg.fingerprint.trim().slice(0, 128),
              IP_HASH_SALT
            );
          }

          if (enforceActiveBanIfNeeded(clientRecord)) return;

          const qLimit = queueRateLimiter.check(clientRecord.ipHash);
          if (!qLimit.allowed) {
            sendToClient(clientId, {
              type: 'moderation_notice',
              severity: 'warning',
              message: `You are reconnecting too fast. Please wait ${Math.ceil(
                qLimit.retryAfterMs / 1000
              )} seconds.`,
            });
            return;
          }

          const validModes: ChatMode[] = ['text', 'video', 'college', 'unmoderated'];
          const validMedia: ChatMedium[] = ['text', 'video'];
          const mode: ChatMode = validModes.includes(msg.mode) ? msg.mode : 'text';
          const medium: ChatMedium = validMedia.includes(msg.medium)
            ? msg.medium
            : mode === 'video'
              ? 'video'
              : 'text';
          const interests = normalizeInterests(msg.interests);
          const collegeDomain =
            typeof msg.collegeDomain === 'string'
              ? msg.collegeDomain.trim().toLowerCase().slice(0, 64)
              : undefined;

          leaveCurrentRoom(clientId, 'left');
          removeFromQueue(clientId);

          const isShadow = banManager.isShadowbanned(
            clientRecord.ipHash,
            clientRecord.fingerprintHash
          );

          const entry: WaitingEntry = {
            clientId,
            mode,
            medium,
            interests,
            collegeDomain: collegeDomain || undefined,
            joinedAt: Date.now(),
            allowAnyFallback: interests.length === 0,
            shadowbanned: isShadow,
          };

          waitingQueue.set(clientId, entry);

          if (tryMatch(clientId)) {
            return;
          }

          sendToClient(clientId, {
            type: 'searching',
            mode,
            medium,
            interests,
            waitingForInterest: interests.length > 0,
            fallbackSeconds: Math.round(INTEREST_FALLBACK_DELAY_MS / 1000),
          });

          if (interests.length > 0) {
            entry.fallbackTimer = setTimeout(() => {
              const current = waitingQueue.get(clientId);
              if (!current) return;
              current.allowAnyFallback = true;
              const matched = tryMatch(clientId);
              if (!matched) {
                sendToClient(clientId, {
                  type: 'fallback_notice',
                  message:
                    'No exact interest match found yet — expanding search to pair you with any available stranger.',
                });
              }
            }, INTEREST_FALLBACK_DELAY_MS);
          }
          break;
        }

        case 'match_any': {
          const entry = waitingQueue.get(clientId);
          if (!entry) return;
          if (entry.fallbackTimer) {
            clearTimeout(entry.fallbackTimer);
            entry.fallbackTimer = undefined;
          }
          entry.allowAnyFallback = true;
          tryMatch(clientId);
          break;
        }

        case 'cancel_queue': {
          removeFromQueue(clientId);
          break;
        }

        case 'leave_room': {
          if (clientRecord.roomId === msg.roomId) {
            leaveCurrentRoom(clientId, 'left');
          }
          break;
        }

        case 'chat_message': {
          if (enforceActiveBanIfNeeded(clientRecord)) return;
          const peerId = getPeerId(msg.roomId, clientId);
          const room = rooms.get(msg.roomId);
          if (!peerId || !room) return;

          // Anti-spam / flood rate limit
          const flood = messageRateLimiter.check(clientId);
          if (!flood.allowed) {
            sendToClient(clientId, {
              type: 'moderation_notice',
              severity: 'warning',
              clientMsgId: msg.clientMsgId,
              message: `Slow down! You are sending messages too fast. Please wait ${Math.ceil(
                flood.retryAfterMs / 1000
              )}s.`,
            });
            if (flood.floodStrikes >= 3) {
              const ban = banManager.recordOffense({
                ipHash: clientRecord.ipHash,
                fingerprintHash: clientRecord.fingerprintHash,
                weight: 1,
                reason: 'Automated spam / message flooding',
              });
              if (ban) {
                void evidenceStore.saveBan(ban);
                if (ban.status !== 'shadowbanned') {
                  leaveCurrentRoom(clientId, 'reported');
                  enforceActiveBanIfNeeded(clientRecord);
                }
              }
            }
            return;
          }

          const rawText = typeof msg.text === 'string' ? msg.text.trim().slice(0, 2000) : '';
          if (!rawText) return;

          // Real-time profanity, CSAM, phishing link & phone/social filter
          const mod = moderateMessage(rawText);
          if (mod.action === 'block') {
            sendToClient(clientId, {
              type: 'moderation_notice',
              severity: mod.severity >= 3 ? 'error' : 'warning',
              clientMsgId: msg.clientMsgId,
              message: mod.reason || 'Message blocked by automated safety filter.',
            });

            if (mod.severity >= 2) {
              const weight = mod.severity === 3 ? 5 : 1;
              const ban = banManager.recordOffense({
                ipHash: clientRecord.ipHash,
                fingerprintHash: clientRecord.fingerprintHash,
                weight,
                reason:
                  mod.severity === 3
                    ? 'Zero-tolerance child safety / explicit content violation'
                    : `Automated content filter violation (${mod.category})`,
              });
              if (ban) {
                void evidenceStore.saveBan(ban);
                if (ban.status !== 'shadowbanned') {
                  leaveCurrentRoom(clientId, 'reported');
                  enforceActiveBanIfNeeded(clientRecord);
                }
              }
            }
            return;
          }

          const finalText = mod.sanitizedText;
          const now = Date.now();
          const senderRole = room.peers[0] === clientId ? 'peer_a' : 'peer_b';

          // Record in ephemeral RAM buffer (wiped unless a report is submitted)
          room.ephemeralTranscript.push({
            senderRole,
            senderHash: clientRecord.ipHash,
            text: finalText,
            timestamp: now,
          });
          if (room.ephemeralTranscript.length > MAX_ROOM_TRANSCRIPT_ENTRIES) {
            room.ephemeralTranscript.shift();
          }

          // Confirm sanitized text back to sender (updates local bubble if masked)
          sendToClient(clientId, {
            type: 'message_ack',
            roomId: msg.roomId,
            clientMsgId: msg.clientMsgId,
            sanitizedText: finalText,
            masked: mod.action === 'mask',
            notice: mod.action === 'mask' ? mod.reason : undefined,
          });

          sendToClient(peerId, {
            type: 'chat_message',
            roomId: msg.roomId,
            id: crypto.randomUUID(),
            text: finalText,
            timestamp: now,
          });
          break;
        }

        case 'typing': {
          const peerId = getPeerId(msg.roomId, clientId);
          if (!peerId) return;
          sendToClient(peerId, {
            type: 'peer_typing',
            roomId: msg.roomId,
            isTyping: Boolean(msg.isTyping),
          });
          break;
        }

        case 'webrtc_offer': {
          const peerId = getPeerId(msg.roomId, clientId);
          if (!peerId || !msg.sdp) return;
          sendToClient(peerId, {
            type: 'webrtc_offer',
            roomId: msg.roomId,
            sdp: msg.sdp,
          });
          break;
        }

        case 'webrtc_answer': {
          const peerId = getPeerId(msg.roomId, clientId);
          if (!peerId || !msg.sdp) return;
          sendToClient(peerId, {
            type: 'webrtc_answer',
            roomId: msg.roomId,
            sdp: msg.sdp,
          });
          break;
        }

        case 'webrtc_ice': {
          const peerId = getPeerId(msg.roomId, clientId);
          if (!peerId || !msg.candidate) return;
          sendToClient(peerId, {
            type: 'webrtc_ice',
            roomId: msg.roomId,
            candidate: msg.candidate,
          });
          break;
        }

        case 'report': {
          const room = rooms.get(msg.roomId);
          if (!room || clientRecord.roomId !== msg.roomId) return;

          const peerId = getPeerId(msg.roomId, clientId);
          const peerClient = peerId ? clients.get(peerId) : null;

          const validCategories: ReportCategory[] = [
            'abuse_harassment',
            'nudity_explicit',
            'spam_bot',
            'underage_user',
          ];
          const category: ReportCategory = validCategories.includes(msg.category)
            ? msg.category
            : 'abuse_harassment';
          const details =
            typeof msg.details === 'string' ? msg.details.trim().slice(0, 500) : '';

          const reporterRole = room.peers[0] === clientId ? 'peer_a' : 'peer_b';
          const nowMs = Date.now();
          const reportId = crypto.randomUUID();
          const retainUntil = computeRetainUntilIso(nowMs);

          const transcriptSnapshot: EvidenceReportRecord['transcript'] =
            room.ephemeralTranscript.map((entry) => ({
              sender:
                entry.senderRole === 'system'
                  ? 'system'
                  : entry.senderRole === reporterRole
                    ? 'reporter'
                    : 'reported',
              text: entry.text,
              timestamp: new Date(entry.timestamp).toISOString(),
            }));

          const evidenceRecord: EvidenceReportRecord = {
            id: reportId,
            roomId: room.id,
            mode: room.mode,
            medium: room.medium,
            category,
            details,
            reporterIpHash: clientRecord.ipHash,
            reportedIpHash: peerClient?.ipHash || 'unknown',
            reporterFingerprintHash: clientRecord.fingerprintHash,
            reportedFingerprintHash: peerClient?.fingerprintHash || 'unknown',
            reportedUserAgent: peerClient?.userAgent || 'unknown',
            sharedInterests: room.sharedInterests,
            transcript: transcriptSnapshot,
            createdAt: new Date(nowMs).toISOString(),
            retainUntil,
          };

          // Persist 180-day evidence record before wiping room RAM
          await evidenceStore.saveReport(evidenceRecord);

          // 1-Click Block pair + automated ban/shadowban escalation on reported peer
          if (peerClient) {
            banManager.blockPair(clientRecord.ipHash, peerClient.ipHash);
            banManager.blockPair(clientRecord.fingerprintHash, peerClient.fingerprintHash);

            const ban = banManager.recordOffense({
              ipHash: peerClient.ipHash,
              fingerprintHash: peerClient.fingerprintHash,
              weight: getReportWeight(category),
              reason: `User safety report: ${category}`,
              now: nowMs,
            });
            if (ban) {
              await evidenceStore.saveBan(ban);
            }
          }

          leaveCurrentRoom(clientId, 'reported');

          if (peerClient) {
            enforceActiveBanIfNeeded(peerClient);
          }

          sendToClient(clientId, {
            type: 'report_submitted',
            roomId: msg.roomId,
            reportId,
            retainUntil,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      messageRateLimiter.clear(clientId);
      removeFromQueue(clientId);
      leaveCurrentRoom(clientId, 'disconnect');
      clients.delete(clientId);
      broadcastOnlineCount();
    });

    ws.on('error', () => {
      messageRateLimiter.clear(clientId);
      removeFromQueue(clientId);
      leaveCurrentRoom(clientId, 'disconnect');
      clients.delete(clientId);
      broadcastOnlineCount();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Omegle server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
