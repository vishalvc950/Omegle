import React, { useState } from 'react';
import type { ChatMedium, ChatMode, ReportCategory } from '../types/chat';

interface ConfirmModalProps {
  isOpen: boolean;
  mode: ChatMode;
  onClose: () => void;
  onConfirm: (options: { mode: ChatMode; medium: ChatMedium; collegeDomain?: string }) => void;
}

const MODE_LABELS: Record<ChatMode, string> = {
  text: 'Text',
  video: 'Video',
  college: 'College student',
  unmoderated: 'Unmoderated',
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  mode,
  onClose,
  onConfirm,
}) => {
  const [selectedMedium, setSelectedMedium] = useState<ChatMedium>(
    mode === 'video' ? 'video' : 'text'
  );
  const [collegeEmail, setCollegeEmail] = useState('');
  const [collegeError, setCollegeError] = useState<string | null>(null);

  React.useEffect(() => {
    setSelectedMedium(mode === 'video' ? 'video' : 'text');
    setCollegeError(null);
  }, [mode, isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    let collegeDomain: string | undefined;
    if (mode === 'college' && collegeEmail.trim()) {
      const cleaned = collegeEmail.trim().toLowerCase();
      const domainMatch = cleaned.includes('@') ? cleaned.split('@')[1] : cleaned;
      if (!domainMatch || !domainMatch.includes('.')) {
        setCollegeError('Enter a valid college domain or .edu email (or leave blank).');
        return;
      }
      collegeDomain = domainMatch;
    }

    const finalMedium: ChatMedium =
      mode === 'text' ? 'text' : mode === 'video' ? 'video' : selectedMedium;

    onConfirm({ mode, medium: finalMedium, collegeDomain });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm md:max-w-md bg-light-surface-container-lowest border border-card-border rounded-lg p-gutter-lg md:p-gutter-xl shadow-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h3
            id="confirm-modal-title"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Start <span>{MODE_LABELS[mode]}</span> Chat
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface-variant border border-card-border hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <p className="font-body text-body-md text-light-on-surface">
          By clicking Confirm &amp; Continue, you confirm that you are{' '}
          <strong>18 years or older</strong> (minors are strictly prohibited) and agree to our Terms
          of Service, Community Guidelines, and India IT Rules (2021) safety policies.
        </p>

        {(mode === 'college' || mode === 'unmoderated') && (
          <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border">
            {mode === 'college' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  College email or domain (optional)
                </span>
                <input
                  type="text"
                  value={collegeEmail}
                  onChange={(e) => {
                    setCollegeEmail(e.target.value);
                    setCollegeError(null);
                  }}
                  placeholder="you@university.edu"
                  className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-on-surface placeholder:text-light-on-surface-variant border border-card-border focus:border-light-secondary focus:ring-1 focus:ring-light-secondary text-body-md font-body"
                />
                {collegeError && (
                  <span className="font-body text-body-sm text-light-error">{collegeError}</span>
                )}
              </label>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Chat format</span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setSelectedMedium('text')}
                  className={`px-gutter-md py-gutter-xs rounded-sm border font-label text-label-md cursor-pointer transition-colors ${
                    selectedMedium === 'text'
                      ? 'bg-notice-bg text-light-on-secondary-container border-notice-border'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-card-border hover:bg-light-surface-container'
                  }`}
                >
                  Text chat
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMedium('video')}
                  className={`px-gutter-md py-gutter-xs rounded-sm border font-label text-label-md cursor-pointer transition-colors inline-flex items-center justify-center gap-gutter-xs ${
                    selectedMedium === 'video'
                      ? 'bg-notice-bg text-light-on-secondary-container border-notice-border'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-card-border hover:bg-light-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    videocam
                  </span>
                  <span>Video chat</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-gutter-sm md:gap-gutter-md pt-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md md:px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-card-border hover:bg-light-surface-container-low font-label text-label-md cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-gutter-lg md:px-gutter-xl py-gutter-sm rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer whitespace-nowrap hover:brightness-105"
          >
            Confirm &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
};

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please enter your feedback before submitting.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message }),
      });
      if (!res.ok) {
        setError('Unable to send feedback right now.');
      } else {
        setSubmitted(true);
        setMessage('');
      }
    } catch {
      setError('Network error sending feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setSubmitted(false);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-card-border rounded-lg p-gutter-lg md:p-gutter-xl shadow-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h3 id="feedback-modal-title" className="font-headline text-headline-md text-light-on-surface">
            Send Feedback
          </h3>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              onClose();
            }}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface-variant border border-card-border hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="px-gutter-md py-gutter-md rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border font-body text-body-md">
              Thank you! Your feedback has been received.
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="px-gutter-lg py-gutter-sm rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Topic</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              >
                <option value="general">General feedback</option>
                <option value="bug">Report a bug</option>
                <option value="safety">Safety &amp; moderation</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Message</span>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share what works well or what we can improve..."
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface placeholder:text-light-on-surface-variant border border-card-border focus:border-light-secondary text-body-md font-body"
              />
            </label>
            {error && <p className="font-body text-body-sm text-light-error">{error}</p>}
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={onClose}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-card-border font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-gutter-lg py-gutter-sm rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (category: ReportCategory, details?: string) => void;
}

const REPORT_CATEGORIES: Array<{ value: ReportCategory; label: string; hint: string }> = [
  {
    value: 'abuse_harassment',
    label: 'Abuse / Harassment',
    hint: 'Hate speech, threats, bullying, or abusive language',
  },
  {
    value: 'nudity_explicit',
    label: 'Nudity / Explicit Content',
    hint: 'Obscene, pornographic, or non-consensual explicit content (Sec. 67 IT Act)',
  },
  {
    value: 'spam_bot',
    label: 'Spam / Bot / Scam',
    hint: 'Phishing links, automated spam, or unsolicited solicitation',
  },
  {
    value: 'underage_user',
    label: 'Underage User (<18)',
    hint: 'Suspected minor — triggers immediate permanent block & urgent review',
  },
];

export const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [category, setCategory] = useState<ReportCategory>('abuse_harassment');
  const [details, setDetails] = useState('');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-card-border rounded-lg p-gutter-lg md:p-gutter-xl shadow-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h3 id="report-modal-title" className="font-headline text-headline-md text-light-on-surface">
            Report &amp; Block Stranger
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface-variant border border-card-border hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant">
          Submitting a report immediately disconnects this chat, blocks re-matching, and preserves
          the chat transcript and technical hashes for 180 days for moderation review (IT Rules,
          2021).
        </p>

        <fieldset className="flex flex-col gap-gutter-xs">
          <legend className="font-label text-label-md text-light-on-surface mb-gutter-xs">
            Select violation category
          </legend>
          {REPORT_CATEGORIES.map((item) => (
            <label
              key={item.value}
              className={`flex items-start gap-gutter-sm p-gutter-sm rounded-sm border cursor-pointer transition-colors ${
                category === item.value
                  ? 'bg-notice-bg border-notice-border'
                  : 'bg-light-surface-container-low border-card-border hover:bg-light-surface-container'
              }`}
            >
              <input
                type="radio"
                name="report-category"
                value={item.value}
                checked={category === item.value}
                onChange={() => setCategory(item.value)}
                className="mt-0.5 text-light-secondary focus:ring-light-secondary"
              />
              <span className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface">{item.label}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {item.hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Additional notes (optional)
          </span>
          <input
            type="text"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={500}
            placeholder="Brief context for reviewers..."
            className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
          />
        </label>

        <div className="flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-card-border font-label text-label-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSubmit(category, details.trim() || undefined);
              setDetails('');
              onClose();
            }}
            className="px-gutter-lg py-gutter-sm rounded-md bg-light-error text-light-on-error border border-light-error font-label text-label-md cursor-pointer hover:brightness-105"
          >
            Report &amp; Disconnect
          </button>
        </div>
      </div>
    </div>
  );
};
