export type ChatMode = 'text' | 'video' | 'college' | 'unmoderated';

export type ChatMedium = 'text' | 'video';

export type ConnectionStatus =
  | 'idle'
  | 'searching'
  | 'matched'
  | 'disconnected';

export type ReportCategory =
  | 'abuse_harassment'
  | 'nudity_explicit'
  | 'spam_bot'
  | 'underage_user';

export interface ChatMessage {
  id: string;
  sender: 'you' | 'stranger' | 'system';
  text: string;
  timestamp: number;
  flagged?: boolean;
}

export type ClientToServerMessage =
  | {
      type: 'hello';
      fingerprint: string;
    }
  | {
      type: 'join_queue';
      mode: ChatMode;
      medium: ChatMedium;
      interests: string[];
      collegeDomain?: string;
      fingerprint?: string;
    }
  | {
      type: 'match_any';
    }
  | {
      type: 'cancel_queue';
    }
  | {
      type: 'leave_room';
      roomId: string;
    }
  | {
      type: 'chat_message';
      roomId: string;
      text: string;
      clientMsgId: string;
    }
  | {
      type: 'typing';
      roomId: string;
      isTyping: boolean;
    }
  | {
      type: 'webrtc_offer';
      roomId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'webrtc_answer';
      roomId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'webrtc_ice';
      roomId: string;
      candidate: RTCIceCandidateInit;
    }
  | {
      type: 'report';
      roomId: string;
      category: ReportCategory;
      details?: string;
    };

export type ServerToClientMessage =
  | {
      type: 'welcome';
      clientId: string;
      onlineCount: number;
    }
  | {
      type: 'online_count';
      count: number;
    }
  | {
      type: 'searching';
      mode: ChatMode;
      medium: ChatMedium;
      interests: string[];
      waitingForInterest: boolean;
      fallbackSeconds?: number;
    }
  | {
      type: 'fallback_notice';
      message: string;
    }
  | {
      type: 'matched';
      roomId: string;
      mode: ChatMode;
      medium: ChatMedium;
      sharedInterests: string[];
      initiator: boolean;
      collegeDomain?: string;
    }
  | {
      type: 'chat_message';
      roomId: string;
      id: string;
      text: string;
      timestamp: number;
    }
  | {
      type: 'message_ack';
      roomId: string;
      clientMsgId: string;
      sanitizedText: string;
      masked: boolean;
      notice?: string;
    }
  | {
      type: 'moderation_notice';
      severity: 'info' | 'warning' | 'error';
      message: string;
      clientMsgId?: string;
    }
  | {
      type: 'banned';
      banType: 'temp_banned' | 'perm_banned';
      reason: string;
      expiresAt: string | null;
    }
  | {
      type: 'peer_typing';
      roomId: string;
      isTyping: boolean;
    }
  | {
      type: 'webrtc_offer';
      roomId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'webrtc_answer';
      roomId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'webrtc_ice';
      roomId: string;
      candidate: RTCIceCandidateInit;
    }
  | {
      type: 'peer_disconnected';
      roomId: string;
      reason: 'left' | 'disconnect' | 'reported';
    }
  | {
      type: 'report_submitted';
      roomId: string;
      reportId: string;
      retainUntil: string;
    }
  | {
      type: 'error';
      message: string;
    };
