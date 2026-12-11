import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, ConnectionStatus } from '../types/chat';

interface ChatTranscriptProps {
  messages: ChatMessage[];
  strangerTyping: boolean;
  status: ConnectionStatus;
  waitingForInterest: boolean;
  onMatchAnyNow: () => void;
  onNewChat: () => void;
  compact?: boolean;
}

export const ChatTranscript: React.FC<ChatTranscriptProps> = ({
  messages,
  strangerTyping,
  status,
  waitingForInterest,
  onMatchAnyNow,
  onNewChat,
  compact = false,
}) => {
  const logRef = useRef<HTMLDivElement | null>(null);
  const [showSoloHint, setShowSoloHint] = useState(false);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, strangerTyping, status]);

  useEffect(() => {
    if (status !== 'searching') {
      setShowSoloHint(false);
      return;
    }
    const timer = setTimeout(() => setShowSoloHint(true), 3500);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div
      ref={logRef}
      id="chat-log"
      className={`flex-1 flex flex-col overflow-y-auto ${
        compact
          ? 'p-gutter-md md:p-gutter-lg gap-gutter-sm min-h-[200px]'
          : 'p-gutter-md md:p-gutter-xl gap-gutter-sm md:gap-gutter-md min-h-[380px] md:min-h-[420px]'
      }`}
    >
      {messages.map((msg) => {
        if (msg.sender === 'system') {
          return (
            <p key={msg.id} className="font-body text-body-sm text-light-on-surface-variant">
              {msg.text}
            </p>
          );
        }
        return (
          <div key={msg.id} className="flex items-baseline gap-gutter-xs">
            <span
              className={`font-label text-label-md shrink-0 ${
                msg.sender === 'stranger' ? 'text-light-primary' : 'text-light-secondary'
              }`}
            >
              {msg.sender === 'stranger' ? 'Stranger:' : 'You:'}
            </span>
            <span className="font-body text-body-md text-light-on-surface whitespace-pre-wrap break-words">
              {msg.text}
            </span>
          </div>
        );
      })}

      {status === 'searching' && showSoloHint && (
        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
          {waitingForInterest && (
            <button
              type="button"
              onClick={onMatchAnyNow}
              className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-secondary border border-card-border hover:bg-notice-bg font-label text-label-sm cursor-pointer"
            >
              Match with anyone now
            </button>
          )}
          <a
            href={window.location.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-body text-body-sm text-light-secondary underline hover:text-light-tertiary"
          >
            Open another window to test 1-on-1
          </a>
        </div>
      )}

      {status === 'matched' && strangerTyping && (
        <p className="font-body text-body-sm text-light-on-surface-variant italic pt-gutter-xs">
          Stranger is typing...
        </p>
      )}

      {status === 'disconnected' && (
        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={onNewChat}
            className="px-gutter-md py-gutter-xs rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer hover:brightness-105"
          >
            New Stranger
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            or press Esc to start a new chat
          </span>
        </div>
      )}
    </div>
  );
};

interface ChatInputBarProps {
  status: ConnectionStatus;
  onDisconnect: () => void;
  onNewChat: () => void;
  onSendMessage: (text: string) => void;
  onTyping: (isTyping: boolean) => void;
  roundedBottom?: boolean;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  status,
  onDisconnect,
  onNewChat,
  onSendMessage,
  onTyping,
  roundedBottom = false,
}) => {
  const [confirmStop, setConfirmStop] = useState(false);
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  useEffect(() => {
    setConfirmStop(false);
    if (status === 'matched') {
      textareaRef.current?.focus();
    }
  }, [status]);

  const handleStopAction = React.useCallback(() => {
    if (status === 'disconnected') {
      onNewChat();
      return;
    }
    if (status === 'searching') {
      onDisconnect();
      return;
    }
    if (!confirmStop) {
      setConfirmStop(true);
      return;
    }
    setConfirmStop(false);
    onDisconnect();
  }, [confirmStop, onDisconnect, onNewChat, status]);

  // Global Esc keyboard shortcut matching classic Omegle
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleStopAction();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [handleStopAction]);

  const handleSend = () => {
    if (status !== 'matched') return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
    setConfirmStop(false);
    lastTypingEmitRef.current = 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    setDraft(next);
    if (confirmStop) setConfirmStop(false);
    if (status === 'matched') {
      const now = Date.now();
      if (!next.trim()) {
        onTyping(false);
        lastTypingEmitRef.current = 0;
      } else if (now - lastTypingEmitRef.current > 1000) {
        onTyping(true);
        lastTypingEmitRef.current = now;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const stopLabel =
    status === 'disconnected' ? 'New' : confirmStop ? 'Really?' : 'Stop';

  return (
    <div
      className={`p-gutter-sm md:p-gutter-md border-t border-card-border bg-light-surface-container-low flex items-stretch gap-gutter-xs md:gap-gutter-sm ${
        roundedBottom ? 'rounded-b-lg' : ''
      }`}
    >
      <button
        id="stop-btn"
        type="button"
        onClick={handleStopAction}
        className={`px-gutter-md md:px-gutter-lg py-gutter-sm rounded-sm md:rounded-md border flex flex-col items-center justify-center md:min-w-[84px] cursor-pointer shrink-0 transition-colors duration-100 ease-out ${
          confirmStop
            ? 'bg-light-surface-variant text-light-primary border-light-outline'
            : status === 'disconnected'
              ? 'bg-notice-bg text-light-on-secondary-container border-notice-border hover:brightness-95'
              : 'bg-light-surface-container-lowest text-light-on-surface border-card-border hover:bg-light-surface-variant'
        }`}
      >
        <span className="font-label text-label-md whitespace-nowrap">{stopLabel}</span>
        <span className="hidden md:inline font-label text-label-sm text-light-on-surface-variant">
          Esc
        </span>
      </button>

      <label className="flex-1 flex flex-col">
        <span className="sr-only font-label text-label-md">Message</span>
        <textarea
          ref={textareaRef}
          rows={1}
          value={draft}
          disabled={status !== 'matched'}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={
            status === 'matched'
              ? 'Type a message...'
              : status === 'searching'
                ? 'Waiting for a stranger...'
                : 'Chat ended. Click New to find another stranger.'
          }
          className="w-full h-full min-h-[40px] max-h-28 px-gutter-sm md:px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-on-surface-variant border border-card-border focus:border-light-secondary focus:ring-1 focus:ring-light-secondary text-body-md font-body resize-none disabled:opacity-60"
        />
      </label>

      <button
        type="button"
        disabled={status !== 'matched' || !draft.trim()}
        onClick={handleSend}
        className="px-gutter-md md:px-gutter-xl py-gutter-sm rounded-sm md:rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary shadow-sm hover:brightness-105 flex flex-col items-center justify-center cursor-pointer shrink-0 disabled:opacity-55 disabled:cursor-not-allowed"
      >
        <span className="font-label text-label-md md:text-label-lg whitespace-nowrap">Send</span>
        <span className="hidden md:inline font-label text-label-sm text-light-on-secondary">
          Enter
        </span>
      </button>
    </div>
  );
};
