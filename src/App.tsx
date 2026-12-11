import { useEffect, useState } from 'react';
import { AgeGateModal } from './components/AgeGateModal';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LegalPages, type LegalPageType } from './components/LegalPages';
import { ConfirmModal, FeedbackModal } from './components/Modals';
import { TextChatView } from './components/TextChatView';
import { VideoChatView } from './components/VideoChatView';
import { useOmegleSession } from './hooks/useOmegleSession';
import type { ChatMedium, ChatMode } from './types/chat';

const INTERESTS_STORAGE_KEY = 'omegle_interests_v1';
const AGE_VERIFIED_STORAGE_KEY = 'omegle_age_verified_18_v1';

function loadInitialInterests(): string[] {
  try {
    const saved = localStorage.getItem(INTERESTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string').slice(0, 15);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return ['music', 'gaming'];
}

function loadInitialAgeVerified(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    return Boolean(localStorage.getItem(AGE_VERIFIED_STORAGE_KEY));
  } catch {
    return false;
  }
}

export default function App() {
  const [interests, setInterests] = useState<string[]>(loadInitialInterests);
  const [ageVerified, setAgeVerified] = useState<boolean>(loadInitialAgeVerified);
  const [confirmMode, setConfirmMode] = useState<ChatMode | null>(null);
  const [legalPage, setLegalPage] = useState<LegalPageType | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const session = useOmegleSession();

  useEffect(() => {
    try {
      localStorage.setItem(INTERESTS_STORAGE_KEY, JSON.stringify(interests));
    } catch {
      // Ignore storage errors
    }
  }, [interests]);

  const handleAgeVerified = () => {
    setAgeVerified(true);
    try {
      localStorage.setItem(AGE_VERIFIED_STORAGE_KEY, new Date().toISOString());
    } catch {
      // Ignore storage errors
    }
  };

  const handleAddInterest = (rawValue: string) => {
    const parts = rawValue
      .split(',')
      .map((s) => s.trim().toLowerCase().slice(0, 32))
      .filter(Boolean);
    if (parts.length === 0) return;

    setInterests((prev) => {
      const next = [...prev];
      for (const tag of parts) {
        if (!next.includes(tag) && next.length < 15) {
          next.push(tag);
        }
      }
      return next;
    });
  };

  const handleRemoveInterest = (tag: string) => {
    setInterests((prev) => prev.filter((item) => item !== tag));
  };

  const handleConfirmStart = ({
    mode,
    medium,
    collegeDomain,
  }: {
    mode: ChatMode;
    medium: ChatMedium;
    collegeDomain?: string;
  }) => {
    setConfirmMode(null);
    setLegalPage(null);
    void session.startSession({
      mode,
      medium,
      interests,
      collegeDomain,
    });
  };

  const isChatView = session.sessionConfig !== null;

  useEffect(() => {
    if (legalPage) {
      const titles: Record<LegalPageType, string> = {
        terms: 'Omegle: Terms of Service',
        privacy: 'Omegle: Privacy Policy',
        guidelines: 'Omegle: Community Guidelines',
        grievance: 'Omegle: Grievance Officer (India IT Rules 2021)',
      };
      document.title = titles[legalPage];
    } else if (!session.sessionConfig) {
      document.title = 'Omegle: Talk to strangers!';
    } else if (session.sessionConfig.medium === 'video') {
      document.title = 'Omegle: Video Chat';
    } else {
      document.title = 'Omegle: Text Chat';
    }
  }, [legalPage, session.sessionConfig]);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-light-background text-light-on-background font-body">
      <Header
        onlineCount={session.onlineCount}
        isChatView={isChatView}
        onGoHome={() => {
          setLegalPage(null);
          session.returnHome();
        }}
        onOpenCollege={() => {
          setLegalPage(null);
          if (isChatView) session.returnHome();
          setConfirmMode('college');
        }}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      {session.banNotice && !legalPage ? (
        <main className="flex-1 w-full max-w-2xl mx-auto px-gutter-md py-gutter-xl flex flex-col items-center justify-center">
          <div className="w-full bg-light-surface-container-lowest border border-card-border rounded-lg shadow-sm p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-error-container text-light-on-error-container shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  gpp_bad
                </span>
              </span>
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                {session.banNotice.banType === 'perm_banned'
                  ? 'Access Permanently Suspended'
                  : 'Access Temporarily Suspended'}
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface">
              Your access to chat rooms has been restricted due to automated safety enforcement:{' '}
              <strong>{session.banNotice.reason}</strong>.
            </p>
            {session.banNotice.expiresAt && (
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Restriction expires: {new Date(session.banNotice.expiresAt).toLocaleString()}
              </p>
            )}
            <div className="pt-gutter-sm border-t border-card-border flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Believe this is an error? Submit an appeal to our Grievance Officer.
              </span>
              <button
                type="button"
                onClick={() => setLegalPage('grievance')}
                className="px-gutter-md py-gutter-xs rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border font-label text-label-md cursor-pointer whitespace-nowrap"
              >
                Grievance Officer
              </button>
            </div>
          </div>
        </main>
      ) : legalPage ? (
        <LegalPages
          activePage={legalPage}
          onSelectPage={(p) => setLegalPage(p)}
          onClose={() => setLegalPage(null)}
        />
      ) : !isChatView ? (
        <HomeView
          interests={interests}
          onAddInterest={handleAddInterest}
          onRemoveInterest={handleRemoveInterest}
          onSelectMode={(mode) => setConfirmMode(mode)}
          onOpenInfo={(type) => setLegalPage(type)}
        />
      ) : session.sessionConfig?.medium === 'video' ? (
        <VideoChatView
          mode={session.sessionConfig.mode}
          status={session.status}
          messages={session.messages}
          sharedInterests={session.sharedInterests}
          strangerTyping={session.strangerTyping}
          waitingForInterest={session.waitingForInterest}
          moderationBanner={session.moderationBanner}
          onDismissBanner={session.dismissModerationBanner}
          localStream={session.localStream}
          remoteStream={session.remoteStream}
          micMuted={session.micMuted}
          cameraOff={session.cameraOff}
          cameraError={session.cameraError}
          onToggleMic={session.toggleMic}
          onToggleCamera={session.toggleCamera}
          onRetryCamera={() => void session.retryCamera()}
          onMatchAnyNow={session.matchAnyNow}
          onDisconnect={session.disconnectChat}
          onNewChat={session.findNewStranger}
          onSendMessage={session.sendMessage}
          onTyping={session.notifyTyping}
          onReport={session.reportStranger}
        />
      ) : (
        <TextChatView
          mode={session.sessionConfig?.mode ?? 'text'}
          status={session.status}
          messages={session.messages}
          sharedInterests={session.sharedInterests}
          strangerTyping={session.strangerTyping}
          waitingForInterest={session.waitingForInterest}
          collegeDomain={session.sessionConfig?.collegeDomain}
          moderationBanner={session.moderationBanner}
          onDismissBanner={session.dismissModerationBanner}
          onMatchAnyNow={session.matchAnyNow}
          onDisconnect={session.disconnectChat}
          onNewChat={session.findNewStranger}
          onSendMessage={session.sendMessage}
          onTyping={session.notifyTyping}
          onSaveLog={session.saveLog}
          onReport={session.reportStranger}
        />
      )}

      {/* Mandatory First-Visit 18+ Age Gate Modal (allows reading LegalPages cleanly) */}
      <AgeGateModal
        isOpen={!ageVerified && !legalPage}
        onVerified={handleAgeVerified}
        onOpenLegal={(page) => setLegalPage(page)}
      />

      <ConfirmModal
        isOpen={confirmMode !== null}
        mode={confirmMode ?? 'text'}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmStart}
      />

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
