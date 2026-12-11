import React, { useState } from 'react';
import type { ChatMessage, ChatMode, ConnectionStatus, ReportCategory } from '../types/chat';
import type { ModerationBannerState } from '../hooks/useOmegleSession';
import { ChatInputBar, ChatTranscript } from './ChatControls';
import { ReportModal } from './Modals';

interface TextChatViewProps {
  mode: ChatMode;
  status: ConnectionStatus;
  messages: ChatMessage[];
  sharedInterests: string[];
  strangerTyping: boolean;
  waitingForInterest: boolean;
  collegeDomain?: string;
  moderationBanner: ModerationBannerState | null;
  onDismissBanner: () => void;
  onMatchAnyNow: () => void;
  onDisconnect: () => void;
  onNewChat: () => void;
  onSendMessage: (text: string) => void;
  onTyping: (isTyping: boolean) => void;
  onSaveLog: () => void;
  onReport: (category: ReportCategory, details?: string) => void;
}

export const TextChatView: React.FC<TextChatViewProps> = ({
  mode,
  status,
  messages,
  sharedInterests,
  strangerTyping,
  waitingForInterest,
  collegeDomain,
  moderationBanner,
  onDismissBanner,
  onMatchAnyNow,
  onDisconnect,
  onNewChat,
  onSendMessage,
  onTyping,
  onSaveLog,
  onReport,
}) => {
  const [reportOpen, setReportOpen] = useState(false);

  const statusHeadline =
    status === 'searching'
      ? 'Looking for someone you can chat with...'
      : status === 'matched'
        ? mode === 'college'
          ? `You're now chatting with a college student${collegeDomain ? ` (${collegeDomain})` : ''}. Say hi!`
          : mode === 'unmoderated'
            ? "You're now chatting with a random stranger (Unmoderated). Say hi!"
            : "You're now chatting with a random stranger. Say hi!"
        : 'Chat ended.';

  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-sm py-gutter-sm md:px-gutter-xl md:py-gutter-lg flex flex-col">
      <div className="flex-1 bg-light-surface-container-lowest border border-card-border rounded-md md:rounded-lg shadow-sm flex flex-col justify-between md:min-h-[580px]">
        {/* Status Header */}
        <div className="px-gutter-md py-gutter-sm md:px-gutter-lg md:py-gutter-md border-b border-card-border bg-light-surface-container-low flex flex-wrap items-center justify-between gap-gutter-xs md:gap-gutter-sm rounded-t-md md:rounded-t-lg">
          <div className="flex flex-wrap items-center gap-gutter-xs md:gap-gutter-sm">
            <h1 className="font-body md:font-title text-body-sm md:text-title-md text-light-on-surface">
              {statusHeadline}
            </h1>
            {sharedInterests.length > 0 && (
              <span className="inline-flex items-center px-gutter-sm py-0.5 md:py-gutter-xs rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border shrink-0">
                <span className="font-label text-label-sm md:hidden">
                  {sharedInterests[0]}
                </span>
                <span className="hidden md:inline font-label text-label-sm">
                  You both like {sharedInterests.join(', ')}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-gutter-xs md:gap-gutter-sm">
            <button
              type="button"
              onClick={onSaveLog}
              disabled={messages.length === 0}
              className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-secondary border border-card-border hover:bg-notice-bg cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-sm whitespace-nowrap">Save log</span>
            </button>

            <button
              type="button"
              disabled={status !== 'matched'}
              onClick={() => setReportOpen(true)}
              aria-label="Report and block stranger"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-error border border-card-border hover:bg-light-error-container hover:text-light-on-error-container cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                flag
              </span>
              <span className="font-label text-label-sm whitespace-nowrap">Report</span>
            </button>
          </div>
        </div>

        {/* Real-time Moderation / Anti-Spam Notice */}
        {moderationBanner && (
          <div
            role="status"
            className={`px-gutter-md py-gutter-xs border-b border-card-border flex items-center justify-between gap-gutter-sm ${
              moderationBanner.severity === 'error'
                ? 'bg-light-error-container text-light-on-error-container'
                : 'bg-notice-bg text-light-on-secondary-container'
            }`}
          >
            <span className="font-body text-body-sm">{moderationBanner.message}</span>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Dismiss notice"
              className="p-0.5 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Transcript */}
        <ChatTranscript
          messages={messages}
          strangerTyping={strangerTyping}
          status={status}
          waitingForInterest={waitingForInterest}
          onMatchAnyNow={onMatchAnyNow}
          onNewChat={onNewChat}
        />

        {/* Bottom Control Bar */}
        <ChatInputBar
          status={status}
          onDisconnect={onDisconnect}
          onNewChat={onNewChat}
          onSendMessage={onSendMessage}
          onTyping={onTyping}
          roundedBottom
        />
      </div>

      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={onReport}
      />
    </main>
  );
};
