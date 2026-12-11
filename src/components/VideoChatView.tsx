import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatMode, ConnectionStatus, ReportCategory } from '../types/chat';
import type { ModerationBannerState } from '../hooks/useOmegleSession';
import { ChatInputBar, ChatTranscript } from './ChatControls';
import { ReportModal } from './Modals';

interface VideoChatViewProps {
  mode: ChatMode;
  status: ConnectionStatus;
  messages: ChatMessage[];
  sharedInterests: string[];
  strangerTyping: boolean;
  waitingForInterest: boolean;
  moderationBanner: ModerationBannerState | null;
  onDismissBanner: () => void;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  cameraOff: boolean;
  cameraError: string | null;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onRetryCamera: () => void;
  onMatchAnyNow: () => void;
  onDisconnect: () => void;
  onNewChat: () => void;
  onSendMessage: (text: string) => void;
  onTyping: (isTyping: boolean) => void;
  onReport: (category: ReportCategory, details?: string) => void;
}

export const VideoChatView: React.FC<VideoChatViewProps> = ({
  mode,
  status,
  messages,
  sharedInterests,
  strangerTyping,
  waitingForInterest,
  moderationBanner,
  onDismissBanner,
  localStream,
  remoteStream,
  micMuted,
  cameraOff,
  cameraError,
  onToggleMic,
  onToggleCamera,
  onRetryCamera,
  onMatchAnyNow,
  onDisconnect,
  onNewChat,
  onSendMessage,
  onTyping,
  onReport,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    const el = localVideoRef.current;
    if (el) {
      el.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (el) {
      el.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const statusHeadline =
    status === 'searching'
      ? 'Looking for someone you can chat with...'
      : status === 'matched'
        ? mode === 'unmoderated'
          ? "You're now chatting with a random stranger (Unmoderated). Say hi!"
          : "You're now chatting with a random stranger. Say hi!"
        : 'Chat ended.';

  const hasRemoteVideo = Boolean(remoteStream && remoteStream.getVideoTracks().length > 0);
  const hasLocalVideo = Boolean(
    localStream && localStream.getVideoTracks().length > 0 && !cameraOff
  );

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-sm py-gutter-sm md:px-gutter-xl md:py-gutter-lg flex flex-col">
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-gutter-sm md:gap-gutter-lg items-stretch">
        {/* Video Feeds Column (Dual stacked on Desktop; PiP inside Stranger on Mobile) */}
        <section
          aria-label="Video feeds"
          className="col-span-1 md:col-span-4 flex flex-col md:gap-gutter-md relative"
        >
          {/* Stranger Video Feed */}
          <div className="relative rounded-md overflow-hidden border border-card-border bg-dark-surface aspect-[4/3] w-full">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
            />

            {!hasRemoteVideo && (
              <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-sm p-gutter-lg text-center bg-dark-surface-container-lowest">
                <span
                  className="material-symbols-outlined text-display-lg text-dark-primary"
                  aria-hidden="true"
                >
                  {status === 'searching'
                    ? 'person_search'
                    : status === 'matched'
                      ? 'videocam_off'
                      : 'person_off'}
                </span>
                <p className="font-body text-body-md text-dark-on-surface">
                  {status === 'searching'
                    ? 'Searching for a stranger...'
                    : status === 'matched'
                      ? 'Waiting for stranger camera...'
                      : 'Stranger disconnected'}
                </p>
              </div>
            )}

            {/* Mobile top-left Stranger label */}
            <div className="md:hidden absolute top-gutter-sm left-gutter-sm px-gutter-sm py-0.5 rounded-sm bg-dark-surface/75">
              <span className="font-label text-label-sm text-dark-on-surface">Stranger</span>
            </div>

            {/* Mobile top-right media controls */}
            <div className="md:hidden absolute top-gutter-sm right-gutter-sm flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={onToggleMic}
                aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`p-1.5 rounded-sm border cursor-pointer ${
                  micMuted
                    ? 'bg-light-error text-light-on-error border-light-error'
                    : 'bg-dark-surface/80 text-dark-on-surface border-dark-outline/40'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {micMuted ? 'mic_off' : 'mic'}
                </span>
              </button>
              <button
                type="button"
                onClick={onToggleCamera}
                aria-label={cameraOff ? 'Turn on camera' : 'Turn off camera'}
                className={`p-1.5 rounded-sm border cursor-pointer ${
                  cameraOff
                    ? 'bg-light-error text-light-on-error border-light-error'
                    : 'bg-dark-surface/80 text-dark-on-surface border-dark-outline/40'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {cameraOff ? 'videocam_off' : 'videocam'}
                </span>
              </button>
            </div>

            {/* Desktop bottom Stranger overlay */}
            <div className="hidden md:flex absolute inset-x-0 bottom-0 px-gutter-md py-gutter-xs bg-dark-surface/90 items-center justify-between">
              <span className="font-label text-label-sm text-dark-on-surface">Stranger</span>
              <span className="font-label text-label-sm text-dark-primary">omegle</span>
            </div>
          </div>

          {/* Local Webcam Feed (PiP on Mobile, Stacked Card on Desktop) */}
          <div className="max-md:absolute max-md:bottom-gutter-sm max-md:right-gutter-sm max-md:w-28 max-md:z-10 max-md:rounded-sm max-md:border-dark-outline max-md:shadow-md md:relative md:w-full md:rounded-md md:border-card-border overflow-hidden border bg-dark-surface aspect-[4/3]">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${
                hasLocalVideo ? 'block' : 'hidden'
              }`}
            />

            {!hasLocalVideo && (
              <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-xs p-gutter-sm text-center bg-dark-surface-container">
                <span
                  className="material-symbols-outlined text-headline-md md:text-headline-lg text-dark-on-surface-variant"
                  aria-hidden="true"
                >
                  videocam_off
                </span>
                <span className="hidden md:block font-body text-body-sm text-dark-on-surface-variant">
                  {cameraError || 'Camera turned off'}
                </span>
                {cameraError && (
                  <button
                    type="button"
                    onClick={onRetryCamera}
                    className="hidden md:inline-flex px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-high text-dark-on-surface border border-dark-outline/40 hover:bg-dark-surface-bright font-label text-label-sm cursor-pointer"
                  >
                    Retry camera
                  </button>
                )}
              </div>
            )}

            {/* Desktop bottom Local overlay with Mic + Cam toggles */}
            <div className="hidden md:flex absolute inset-x-0 bottom-0 px-gutter-md py-gutter-xs bg-dark-surface/75 items-center justify-between">
              <span className="font-label text-label-sm text-dark-on-surface">You</span>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={onToggleMic}
                  aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`p-1 rounded-sm cursor-pointer transition-colors ${
                    micMuted
                      ? 'bg-light-error text-light-on-error'
                      : 'bg-dark-surface-container-high text-dark-on-surface hover:bg-dark-surface-bright'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {micMuted ? 'mic_off' : 'mic'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleCamera}
                  aria-label={cameraOff ? 'Turn on camera' : 'Turn off camera'}
                  className={`p-1 rounded-sm cursor-pointer transition-colors ${
                    cameraOff
                      ? 'bg-light-error text-light-on-error'
                      : 'bg-dark-surface-container-high text-dark-on-surface hover:bg-dark-surface-bright'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {cameraOff ? 'videocam_off' : 'videocam'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Live Chat Transcript & Controls */}
        <section
          aria-label="Chat conversation"
          className="col-span-1 md:col-span-8 bg-light-surface-container-lowest border border-card-border rounded-md shadow-sm flex flex-col justify-between md:min-h-[540px]"
        >
          {/* Status Banner */}
          <div className="px-gutter-md py-gutter-sm md:px-gutter-lg md:py-gutter-md border-b border-card-border bg-light-surface-container-low flex flex-wrap items-center justify-between gap-gutter-xs md:gap-gutter-sm rounded-t-md">
            <div className="flex flex-wrap items-center gap-gutter-xs md:gap-gutter-sm">
              <span className="font-body md:font-title text-body-sm md:text-title-md text-light-on-surface">
                {statusHeadline}
              </span>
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

          {/* Chat Log */}
          <ChatTranscript
            messages={messages}
            strangerTyping={strangerTyping}
            status={status}
            waitingForInterest={waitingForInterest}
            onMatchAnyNow={onMatchAnyNow}
            onNewChat={onNewChat}
            compact
          />

          {/* Bottom Omegle Control Bar */}
          <ChatInputBar
            status={status}
            onDisconnect={onDisconnect}
            onNewChat={onNewChat}
            onSendMessage={onSendMessage}
            onTyping={onTyping}
          />
        </section>
      </div>

      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={onReport}
      />
    </main>
  );
};
