import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ChatMedium,
  ChatMessage,
  ChatMode,
  ClientToServerMessage,
  ConnectionStatus,
  ReportCategory,
  ServerToClientMessage,
} from '../types/chat';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const FINGERPRINT_STORAGE_KEY = 'omegle_device_fp_v1';

function getOrCreateClientFingerprint(): string {
  try {
    const existing = localStorage.getItem(FINGERPRINT_STORAGE_KEY);
    if (existing && existing.length >= 16) return existing;
    const raw = [
      navigator.language || 'en',
      String(screen.width),
      String(screen.height),
      String(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
      crypto.randomUUID(),
    ].join('|');
    localStorage.setItem(FINGERPRINT_STORAGE_KEY, raw);
    return raw;
  } catch {
    return `ephemeral-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  }
}

export interface ActiveSessionConfig {
  mode: ChatMode;
  medium: ChatMedium;
  interests: string[];
  collegeDomain?: string;
}

export interface BanNoticeState {
  banType: 'temp_banned' | 'perm_banned';
  reason: string;
  expiresAt: string | null;
}

export interface ModerationBannerState {
  severity: 'info' | 'warning' | 'error';
  message: string;
}

export function useOmegleSession() {
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [sessionConfig, setSessionConfig] = useState<ActiveSessionConfig | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [sharedInterests, setSharedInterests] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [strangerTyping, setStrangerTyping] = useState(false);
  const [waitingForInterest, setWaitingForInterest] = useState(false);
  const [disconnectReason, setDisconnectReason] = useState<'you' | 'stranger' | 'reported' | null>(
    null
  );
  const [banNotice, setBanNotice] = useState<BanNoticeState | null>(null);
  const [moderationBanner, setModerationBanner] = useState<ModerationBannerState | null>(null);

  // Media & WebRTC states
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const sessionConfigRef = useRef<ActiveSessionConfig | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fingerprintRef = useRef<string>(getOrCreateClientFingerprint());

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    sessionConfigRef.current = sessionConfig;
  }, [sessionConfig]);

  const showModerationBanner = useCallback(
    (severity: ModerationBannerState['severity'], message: string) => {
      setModerationBanner({ severity, message });
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
      bannerTimeoutRef.current = setTimeout(() => {
        setModerationBanner(null);
      }, 6000);
    },
    []
  );

  const sendWs = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const cleanupPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setRemoteStream(null);
  }, []);

  const stopLocalMedia = useCallback(() => {
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setMicMuted(false);
    setCameraOff(false);
    setCameraError(null);
  }, []);

  const acquireLocalMedia = useCallback(async (): Promise<MediaStream | null> => {
    if (localStreamRef.current) {
      return localStreamRef.current;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera and microphone are not supported in this browser.');
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      setCameraError(null);
      setMicMuted(false);
      setCameraOff(false);
      return stream;
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = audioOnly;
        setLocalStream(audioOnly);
        setCameraOff(true);
        setCameraError('Camera unavailable — audio only.');
        return audioOnly;
      } catch {
        setCameraError('Camera and microphone permission denied or unavailable.');
        return null;
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    async (activeRoomId: string, initiator: boolean) => {
      cleanupPeerConnection();

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      const stream = await acquireLocalMedia();
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      const incoming = new MediaStream();
      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          setRemoteStream(event.streams[0]);
        } else {
          incoming.addTrack(event.track);
          setRemoteStream(incoming);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'webrtc_ice',
            roomId: activeRoomId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      if (initiator) {
        try {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          await pc.setLocalDescription(offer);
          sendWs({
            type: 'webrtc_offer',
            roomId: activeRoomId,
            sdp: offer,
          });
        } catch {
          // Offer creation failed; peer can still text chat
        }
      }

      return pc;
    },
    [acquireLocalMedia, cleanupPeerConnection, sendWs]
  );

  // Clean disconnect on tab close / navigation away
  useEffect(() => {
    const handleUnload = () => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        if (roomIdRef.current) {
          ws.send(JSON.stringify({ type: 'leave_room', roomId: roomIdRef.current }));
        } else {
          ws.send(JSON.stringify({ type: 'cancel_queue' }));
        }
        ws.close();
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  // Manage persistent WebSocket connection
  useEffect(() => {
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempts = 0;

    function connect() {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttempts = 0;
        setWsConnected(true);
        ws.send(
          JSON.stringify({
            type: 'hello',
            fingerprint: fingerprintRef.current,
          } satisfies ClientToServerMessage)
        );
      };

      ws.onmessage = async (event) => {
        if (disposed) return;
        let data: ServerToClientMessage;
        try {
          data = JSON.parse(event.data as string) as ServerToClientMessage;
        } catch {
          return;
        }

        switch (data.type) {
          case 'welcome': {
            setOnlineCount(Math.max(1, data.onlineCount));
            break;
          }
          case 'online_count': {
            setOnlineCount(Math.max(1, data.count));
            break;
          }
          case 'searching': {
            setStatus('searching');
            setRoomId(null);
            setSharedInterests([]);
            setStrangerTyping(false);
            setWaitingForInterest(data.waitingForInterest);
            setDisconnectReason(null);
            setMessages([
              {
                id: 'sys-searching',
                sender: 'system',
                text:
                  data.interests.length > 0
                    ? `Looking for someone who also likes ${data.interests.join(', ')} (auto-falls back to random pairing in ${data.fallbackSeconds ?? 7}s)...`
                    : 'Looking for someone you can chat with...',
                timestamp: Date.now(),
              },
            ]);
            break;
          }
          case 'fallback_notice': {
            setWaitingForInterest(false);
            setMessages((prev) => [
              ...prev,
              {
                id: `sys-fallback-${Date.now()}`,
                sender: 'system',
                text: data.message,
                timestamp: Date.now(),
              },
            ]);
            break;
          }
          case 'matched': {
            setStatus('matched');
            setRoomId(data.roomId);
            setSharedInterests(data.sharedInterests);
            setStrangerTyping(false);
            setWaitingForInterest(false);
            setDisconnectReason(null);
            setModerationBanner(null);
            setMessages([
              {
                id: `sys-connected-${data.roomId}`,
                sender: 'system',
                text:
                  data.medium === 'video'
                    ? 'Connected. Video is monitored — keep it clean. Use Report & Block if anything violates our guidelines.'
                    : 'Chats are anonymous unless you tell someone who you are (not recommended!). Automated profanity & link filtering is active.',
                timestamp: Date.now(),
              },
            ]);
            if (data.medium === 'video') {
              await createPeerConnection(data.roomId, data.initiator);
            }
            break;
          }
          case 'chat_message': {
            if (data.roomId !== roomIdRef.current) return;
            setStrangerTyping(false);
            setMessages((prev) => {
              if (prev.some((m) => m.id === data.id)) return prev;
              return [
                ...prev,
                {
                  id: data.id,
                  sender: 'stranger',
                  text: data.text,
                  timestamp: data.timestamp,
                },
              ];
            });
            break;
          }
          case 'message_ack': {
            if (data.roomId !== roomIdRef.current) return;
            if (data.masked) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === data.clientMsgId ? { ...m, text: data.sanitizedText } : m
                )
              );
              if (data.notice) {
                showModerationBanner('info', data.notice);
              }
            }
            break;
          }
          case 'moderation_notice': {
            if (data.clientMsgId) {
              // Remove optimistically appended blocked message
              setMessages((prev) => prev.filter((m) => m.id !== data.clientMsgId));
            }
            showModerationBanner(data.severity, data.message);
            break;
          }
          case 'banned': {
            cleanupPeerConnection();
            setRoomId(null);
            setStrangerTyping(false);
            setWaitingForInterest(false);
            setStatus('disconnected');
            setBanNotice({
              banType: data.banType,
              reason: data.reason,
              expiresAt: data.expiresAt,
            });
            break;
          }
          case 'peer_typing': {
            if (data.roomId !== roomIdRef.current) return;
            setStrangerTyping(data.isTyping);
            break;
          }
          case 'webrtc_offer': {
            if (data.roomId !== roomIdRef.current) return;
            const pc = pcRef.current ?? (await createPeerConnection(data.roomId, false));
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              for (const candidate of pendingCandidatesRef.current) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
              }
              pendingCandidatesRef.current = [];
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWs({
                type: 'webrtc_answer',
                roomId: data.roomId,
                sdp: answer,
              });
            } catch {
              // Ignore signaling race
            }
            break;
          }
          case 'webrtc_answer': {
            if (data.roomId !== roomIdRef.current || !pcRef.current) return;
            try {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.sdp));
              for (const candidate of pendingCandidatesRef.current) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
              }
              pendingCandidatesRef.current = [];
            } catch {
              // Ignore signaling race
            }
            break;
          }
          case 'webrtc_ice': {
            if (data.roomId !== roomIdRef.current) return;
            if (pcRef.current && pcRef.current.remoteDescription) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
            } else {
              pendingCandidatesRef.current.push(data.candidate);
            }
            break;
          }
          case 'peer_disconnected': {
            if (data.roomId !== roomIdRef.current) return;
            cleanupPeerConnection();
            setRoomId(null);
            setStrangerTyping(false);
            setStatus('disconnected');
            setDisconnectReason(data.reason === 'reported' ? 'reported' : 'stranger');
            setMessages((prev) => [
              ...prev,
              {
                id: `sys-dc-${Date.now()}`,
                sender: 'system',
                text: 'Stranger has disconnected.',
                timestamp: Date.now(),
              },
            ]);
            break;
          }
          case 'report_submitted': {
            cleanupPeerConnection();
            setRoomId(null);
            setStrangerTyping(false);
            setStatus('disconnected');
            setDisconnectReason('reported');
            setMessages((prev) => [
              ...prev,
              {
                id: `sys-rep-${Date.now()}`,
                sender: 'system',
                text: `Report submitted & stranger blocked (Reference ID: ${data.reportId}). Transcript & metadata preserved securely for 180 days per IT Rules, 2021.`,
                timestamp: Date.now(),
              },
            ]);
            break;
          }
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsConnected(false);
        const delay = Math.min(4000, 600 * Math.pow(1.5, reconnectAttempts));
        reconnectAttempts += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
      cleanupPeerConnection();
      stopLocalMedia();
      wsRef.current?.close();
    };
  }, [cleanupPeerConnection, createPeerConnection, sendWs, showModerationBanner, stopLocalMedia]);

  const startSession = useCallback(
    async (config: ActiveSessionConfig) => {
      if (banNotice) return;
      cleanupPeerConnection();
      setSessionConfig(config);
      setRoomId(null);
      setSharedInterests([]);
      setStrangerTyping(false);
      setDisconnectReason(null);
      setModerationBanner(null);
      setStatus('searching');
      setWaitingForInterest(config.interests.length > 0);
      setMessages([
        {
          id: 'sys-searching-init',
          sender: 'system',
          text:
            config.interests.length > 0
              ? `Looking for someone who also likes ${config.interests.join(', ')} (auto-falls back to random pairing in 7s)...`
              : 'Looking for someone you can chat with...',
          timestamp: Date.now(),
        },
      ]);

      if (config.medium === 'video') {
        await acquireLocalMedia();
      } else {
        stopLocalMedia();
      }

      sendWs({
        type: 'join_queue',
        mode: config.mode,
        medium: config.medium,
        interests: config.interests,
        collegeDomain: config.collegeDomain,
        fingerprint: fingerprintRef.current,
      });
    },
    [acquireLocalMedia, banNotice, cleanupPeerConnection, sendWs, stopLocalMedia]
  );

  const matchAnyNow = useCallback(() => {
    setWaitingForInterest(false);
    sendWs({ type: 'match_any' });
  }, [sendWs]);

  const disconnectChat = useCallback(() => {
    const activeRoom = roomIdRef.current;
    if (activeRoom) {
      sendWs({ type: 'leave_room', roomId: activeRoom });
    } else {
      sendWs({ type: 'cancel_queue' });
    }
    cleanupPeerConnection();
    setRoomId(null);
    setStrangerTyping(false);
    setWaitingForInterest(false);
    setStatus('disconnected');
    setDisconnectReason('you');
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-you-dc-${Date.now()}`,
        sender: 'system',
        text: 'You have disconnected.',
        timestamp: Date.now(),
      },
    ]);
  }, [cleanupPeerConnection, sendWs]);

  const findNewStranger = useCallback(() => {
    if (!sessionConfigRef.current || banNotice) return;
    void startSession(sessionConfigRef.current);
  }, [banNotice, startSession]);

  const returnHome = useCallback(() => {
    const activeRoom = roomIdRef.current;
    if (activeRoom) {
      sendWs({ type: 'leave_room', roomId: activeRoom });
    } else {
      sendWs({ type: 'cancel_queue' });
    }
    cleanupPeerConnection();
    stopLocalMedia();
    setSessionConfig(null);
    setRoomId(null);
    setSharedInterests([]);
    setStrangerTyping(false);
    setWaitingForInterest(false);
    setDisconnectReason(null);
    setModerationBanner(null);
    setMessages([]);
    setStatus('idle');
  }, [cleanupPeerConnection, sendWs, stopLocalMedia]);

  const sendMessage = useCallback(
    (rawText: string) => {
      const activeRoom = roomIdRef.current;
      const text = rawText.trim();
      if (!activeRoom || !text || status !== 'matched') return;
      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setMessages((prev) => [
        ...prev,
        {
          id,
          sender: 'you',
          text,
          timestamp: Date.now(),
        },
      ]);
      sendWs({
        type: 'chat_message',
        roomId: activeRoom,
        text,
        clientMsgId: id,
      });
      sendWs({
        type: 'typing',
        roomId: activeRoom,
        isTyping: false,
      });
    },
    [sendWs, status]
  );

  const notifyTyping = useCallback(
    (isTyping: boolean) => {
      const activeRoom = roomIdRef.current;
      if (!activeRoom || status !== 'matched') return;
      sendWs({
        type: 'typing',
        roomId: activeRoom,
        isTyping,
      });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (isTyping) {
        typingTimeoutRef.current = setTimeout(() => {
          if (roomIdRef.current) {
            sendWs({
              type: 'typing',
              roomId: roomIdRef.current,
              isTyping: false,
            });
          }
        }, 2500);
      }
    },
    [sendWs, status]
  );

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setMicMuted(nextMuted);
  }, [micMuted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) return;
    const nextOff = !cameraOff;
    for (const track of videoTracks) {
      track.enabled = !nextOff;
    }
    setCameraOff(nextOff);
  }, [cameraOff]);

  const retryCamera = useCallback(async () => {
    stopLocalMedia();
    const stream = await acquireLocalMedia();
    if (stream && pcRef.current) {
      for (const track of stream.getTracks()) {
        pcRef.current.addTrack(track, stream);
      }
    }
  }, [acquireLocalMedia, stopLocalMedia]);

  const reportStranger = useCallback(
    (category: ReportCategory, details?: string) => {
      const activeRoom = roomIdRef.current;
      if (!activeRoom) return;
      sendWs({
        type: 'report',
        roomId: activeRoom,
        category,
        details,
      });
    },
    [sendWs]
  );

  const saveLog = useCallback(() => {
    const lines = messages.map((m) => {
      if (m.sender === 'system') return `[System] ${m.text}`;
      return `${m.sender === 'you' ? 'You' : 'Stranger'}: ${m.text}`;
    });
    const content = `Omegle Chat Log (${new Date().toLocaleString()})\n${'='.repeat(40)}\n\n${lines.join('\n')}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `omegle-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [messages]);

  return {
    wsConnected,
    onlineCount,
    status,
    sessionConfig,
    roomId,
    sharedInterests,
    messages,
    strangerTyping,
    waitingForInterest,
    disconnectReason,
    banNotice,
    moderationBanner,
    dismissModerationBanner: () => setModerationBanner(null),
    localStream,
    remoteStream,
    micMuted,
    cameraOff,
    cameraError,
    startSession,
    matchAnyNow,
    disconnectChat,
    findNewStranger,
    returnHome,
    sendMessage,
    notifyTyping,
    toggleMic,
    toggleCamera,
    retryCamera,
    reportStranger,
    saveLog,
  };
}
