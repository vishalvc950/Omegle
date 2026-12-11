import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type ReportCategory =
  | 'abuse_harassment'
  | 'nudity_explicit'
  | 'spam_bot'
  | 'underage_user';

export interface EphemeralTranscriptEntry {
  senderRole: 'peer_a' | 'peer_b' | 'system';
  senderHash: string;
  text: string;
  timestamp: number;
}

export interface EvidenceReportRecord {
  id: string;
  roomId: string;
  mode: string;
  medium: string;
  category: ReportCategory;
  details: string;
  reporterIpHash: string;
  reportedIpHash: string;
  reporterFingerprintHash: string;
  reportedFingerprintHash: string;
  reportedUserAgent: string;
  sharedInterests: string[];
  transcript: Array<{
    sender: 'reporter' | 'reported' | 'system';
    text: string;
    timestamp: string;
  }>;
  createdAt: string;
  retainUntil: string; // Mandatory 180-day retention under IT Rules 2021 Rule 3(1)(g)
}

export interface BanRecord {
  keyHash: string;
  keyType: 'ip' | 'fingerprint';
  status: 'shadowbanned' | 'temp_banned' | 'perm_banned';
  reason: string;
  strikeCount: number;
  createdAt: number;
  expiresAt: number | null; // null = permanent
}

export interface GrievanceTicketRecord {
  ticketId: string;
  complainantName: string;
  complainantEmail: string;
  category:
    | 'non_consensual_intimate'
    | 'impersonation'
    | 'csam_minor_safety'
    | 'harassment_defamation'
    | 'privacy_data'
    | 'other';
  referenceId?: string;
  description: string;
  slaHours: number;
  submittedIpHash: string;
  createdAt: string;
  retainUntil: string;
}

export const RETENTION_DAYS = 180;
export const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function computeRetainUntilIso(fromMs: number = Date.now()): string {
  return new Date(fromMs + RETENTION_MS).toISOString();
}

export function hashIdentifier(rawValue: string, salt: string): string {
  const normalized = rawValue.trim().toLowerCase() || 'unknown';
  return crypto.createHmac('sha256', salt).update(normalized).digest('hex');
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
  floodStrikes: number;
}

/**
 * Sliding-window flood / spam rate limiter per client key.
 */
export class FloodRateLimiter {
  private buckets = new Map<string, { timestamps: number[]; strikes: number; cooldownUntil: number }>();

  constructor(
    private readonly maxEvents: number = 6,
    private readonly windowMs: number = 5000,
    private readonly cooldownMs: number = 4000
  ) {}

  check(key: string, now: number = Date.now()): RateLimitResult {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [], strikes: 0, cooldownUntil: 0 };
      this.buckets.set(key, bucket);
    }

    if (bucket.cooldownUntil > now) {
      return {
        allowed: false,
        retryAfterMs: bucket.cooldownUntil - now,
        floodStrikes: bucket.strikes,
      };
    }

    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < this.windowMs);

    if (bucket.timestamps.length >= this.maxEvents) {
      bucket.strikes += 1;
      bucket.cooldownUntil = now + this.cooldownMs;
      return {
        allowed: false,
        retryAfterMs: this.cooldownMs,
        floodStrikes: bucket.strikes,
      };
    }

    bucket.timestamps.push(now);
    return {
      allowed: true,
      retryAfterMs: 0,
      floodStrikes: bucket.strikes,
    };
  }

  clear(key: string): void {
    this.buckets.delete(key);
  }
}

/**
 * Automated Ban, Shadowban, and 1-Click Pair Block Engine.
 */
export class BanManager {
  private strikesByHash = new Map<string, number>();
  private bans = new Map<string, BanRecord>();
  private blockedPairs = new Set<string>(); // "hashA::hashB" sorted

  private pairKey(hashA: string, hashB: string): string {
    return hashA < hashB ? `${hashA}::${hashB}` : `${hashB}::${hashA}`;
  }

  blockPair(hashA: string, hashB: string): void {
    if (!hashA || !hashB || hashA === hashB) return;
    this.blockedPairs.add(this.pairKey(hashA, hashB));
  }

  isPairBlocked(hashA: string, hashB: string): boolean {
    if (!hashA || !hashB) return false;
    return this.blockedPairs.has(this.pairKey(hashA, hashB));
  }

  getActiveBan(ipHash: string, fingerprintHash?: string, now: number = Date.now()): BanRecord | null {
    const keys = [ipHash, fingerprintHash].filter((k): k is string => Boolean(k));
    let worst: BanRecord | null = null;
    const rank = { shadowbanned: 1, temp_banned: 2, perm_banned: 3 };

    for (const key of keys) {
      const rec = this.bans.get(key);
      if (!rec) continue;
      if (rec.expiresAt !== null && rec.expiresAt <= now) {
        this.bans.delete(key);
        continue;
      }
      if (!worst || rank[rec.status] > rank[worst.status]) {
        worst = rec;
      }
    }
    return worst;
  }

  isShadowbanned(ipHash: string, fingerprintHash?: string, now: number = Date.now()): boolean {
    const ban = this.getActiveBan(ipHash, fingerprintHash, now);
    return ban?.status === 'shadowbanned';
  }

  recordOffense(params: {
    ipHash: string;
    fingerprintHash?: string;
    weight: number; // 1 = standard report/flood, 2 = nudity/harassment, 5 = CSAM/underage immediate perm ban
    reason: string;
    now?: number;
  }): BanRecord | null {
    const now = params.now ?? Date.now();
    const keys: Array<{ hash: string; type: 'ip' | 'fingerprint' }> = [
      { hash: params.ipHash, type: 'ip' },
    ];
    if (params.fingerprintHash && params.fingerprintHash !== params.ipHash) {
      keys.push({ hash: params.fingerprintHash, type: 'fingerprint' });
    }

    let highestResult: BanRecord | null = null;

    for (const { hash, type } of keys) {
      const nextStrikes = (this.strikesByHash.get(hash) ?? 0) + params.weight;
      this.strikesByHash.set(hash, nextStrikes);

      let status: BanRecord['status'] | null = null;
      let expiresAt: number | null = null;

      if (nextStrikes >= 5) {
        status = 'perm_banned';
        expiresAt = null;
      } else if (nextStrikes >= 3) {
        status = 'temp_banned';
        expiresAt = now + 24 * 60 * 60 * 1000; // 24-hour temp ban
      } else if (nextStrikes >= 2) {
        status = 'shadowbanned';
        expiresAt = now + 6 * 60 * 60 * 1000; // 6-hour shadowban isolation
      }

      if (status) {
        const record: BanRecord = {
          keyHash: hash,
          keyType: type,
          status,
          reason: params.reason,
          strikeCount: nextStrikes,
          createdAt: now,
          expiresAt,
        };
        this.bans.set(hash, record);
        highestResult = record;
      }
    }

    return highestResult;
  }
}

/**
 * 180-day Compliance Evidence Store.
 * Writes append-only JSONL records to disk (and optionally mirrors to Supabase REST API
 * when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set in process.env).
 */
export class ComplianceEvidenceStore {
  private readonly dirPath: string;
  private readonly reportsFile: string;
  private readonly grievancesFile: string;
  private readonly bansFile: string;

  constructor(baseDir: string = path.resolve(process.cwd(), '.data', 'compliance')) {
    this.dirPath = baseDir;
    this.reportsFile = path.join(this.dirPath, 'reports_180d.jsonl');
    this.grievancesFile = path.join(this.dirPath, 'grievances_180d.jsonl');
    this.bansFile = path.join(this.dirPath, 'bans.jsonl');
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.dirPath)) {
      fs.mkdirSync(this.dirPath, { recursive: true });
    }
  }

  private appendJsonLine(filePath: string, payload: unknown): void {
    this.ensureDir();
    fs.appendFileSync(filePath, `${JSON.stringify(payload)}\n`, 'utf8');
  }

  private async mirrorToSupabase(table: string, row: Record<string, unknown>): Promise<void> {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) return;

    try {
      const endpoint = new URL(`/rest/v1/${table}`, supabaseUrl);
      await fetch(endpoint.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(row),
      });
    } catch {
      // Local append-only evidence log remains the guaranteed fallback
    }
  }

  async saveReport(record: EvidenceReportRecord): Promise<void> {
    this.appendJsonLine(this.reportsFile, record);
    await this.mirrorToSupabase('reports', {
      id: record.id,
      room_id: record.roomId,
      mode: record.mode,
      medium: record.medium,
      category: record.category,
      details: record.details,
      reporter_ip_hash: record.reporterIpHash,
      reported_ip_hash: record.reportedIpHash,
      reporter_fingerprint_hash: record.reporterFingerprintHash,
      reported_fingerprint_hash: record.reportedFingerprintHash,
      reported_user_agent: record.reportedUserAgent,
      shared_interests: record.sharedInterests,
      transcript: record.transcript,
      created_at: record.createdAt,
      retain_until: record.retainUntil,
    });
  }

  async saveBan(record: BanRecord): Promise<void> {
    this.appendJsonLine(this.bansFile, record);
    await this.mirrorToSupabase('banned_users', {
      identifier_hash: record.keyHash,
      identifier_type: record.keyType,
      ban_type: record.status,
      reason: record.reason,
      strike_count: record.strikeCount,
      created_at: new Date(record.createdAt).toISOString(),
      expires_at: record.expiresAt ? new Date(record.expiresAt).toISOString() : null,
    });
  }

  async saveGrievance(record: GrievanceTicketRecord): Promise<void> {
    this.appendJsonLine(this.grievancesFile, record);
    await this.mirrorToSupabase('grievance_tickets', {
      ticket_id: record.ticketId,
      complainant_name: record.complainantName,
      complainant_email: record.complainantEmail,
      category: record.category,
      reference_id: record.referenceId ?? null,
      description: record.description,
      sla_hours: record.slaHours,
      submitted_ip_hash: record.submittedIpHash,
      created_at: record.createdAt,
      retain_until: record.retainUntil,
    });
  }
}

export function getGrievanceSlaHours(category: GrievanceTicketRecord['category']): number {
  if (
    category === 'non_consensual_intimate' ||
    category === 'impersonation' ||
    category === 'csam_minor_safety'
  ) {
    return 24; // Rule 3(2)(b) IT Rules 2021: mandatory 24-hour removal for NCII/impersonation/CSAM
  }
  return 72; // Standard statutory takedown window (acknowledgement within 24h, resolution <= 15 days)
}
