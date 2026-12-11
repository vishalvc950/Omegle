import React, { useState } from 'react';
import type { LegalPageType } from './LegalPages';

interface AgeGateModalProps {
  isOpen: boolean;
  onVerified: () => void;
  onOpenLegal: (page: LegalPageType) => void;
}

export const AgeGateModal: React.FC<AgeGateModalProps> = ({
  isOpen,
  onVerified,
  onOpenLegal,
}) => {
  const [confirmed18, setConfirmed18] = useState(false);
  const [confirmedRules, setConfirmedRules] = useState(false);
  const [underageBlocked, setUnderageBlocked] = useState(false);

  if (!isOpen) return null;

  const canEnter = confirmed18 && confirmedRules;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className="fixed inset-0 z-50 bg-light-on-surface/70 backdrop-blur-[2px] flex items-center justify-center p-gutter-md md:p-gutter-lg overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-light-surface-container-lowest border border-card-border rounded-lg p-gutter-lg md:p-gutter-xl shadow-lg flex flex-col gap-gutter-md my-auto">
        {underageBlocked ? (
          <>
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-error-container text-light-on-error-container shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  block
                </span>
              </span>
              <h2
                id="age-gate-title"
                className="font-headline text-headline-lg text-light-on-surface"
              >
                Access Restricted (18+ Only)
              </h2>
            </div>

            <p className="font-body text-body-md text-light-on-surface">
              This anonymous chat platform is strictly restricted to adults aged{' '}
              <strong>18 years and older</strong> in compliance with child safety laws and
              India&apos;s Digital Personal Data Protection (DPDP) Act. Minors are not permitted to
              access or use this service.
            </p>

            <div className="p-gutter-md rounded-sm bg-notice-bg border border-notice-border text-light-on-secondary-container font-body text-body-sm">
              If you are under 18 and need support or want to report online abuse in India, contact{' '}
              <strong>Childline India (1098)</strong> or the National Cyber Crime Reporting Portal
              at <strong>cybercrime.gov.in</strong>.
            </div>

            <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-card-border">
              <button
                type="button"
                onClick={() => setUnderageBlocked(false)}
                className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
              >
                Go back
              </button>
              <a
                href="https://cybercrime.gov.in"
                rel="noopener noreferrer"
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border hover:bg-notice-bg font-label text-label-md whitespace-nowrap"
              >
                Leave Site
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-primary-container text-light-on-primary-container shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  verified_user
                </span>
              </span>
              <div className="flex flex-col">
                <h2
                  id="age-gate-title"
                  className="font-headline text-headline-lg text-light-on-surface"
                >
                  Age &amp; Safety Verification (18+)
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Mandatory check before entering Omegle
                </span>
              </div>
            </div>

            <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
              <p className="font-body text-body-md text-light-on-surface">
                <strong>Strictly 18+ Only.</strong> Persons under 18 years of age are strictly
                prohibited from using this platform in accordance with child safety laws and
                India&apos;s Digital Personal Data Protection (DPDP) Act.
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Chats are subject to automated profanity, link, and safety filters. Obscene,
                non-consensual, defamatory, or unlawful content (Section 67 IT Act &amp; Rule
                3(1)(b) IT Rules, 2021) is strictly prohibited. Reported abuse transcripts and
                technical hashes are preserved for 180 days under Rule 3(1)(g).
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <label className="flex items-start gap-gutter-sm cursor-pointer p-gutter-sm rounded-sm border border-card-border bg-light-surface-container-lowest hover:bg-light-surface-container-low">
                <input
                  type="checkbox"
                  checked={confirmed18}
                  onChange={(e) => setConfirmed18(e.target.checked)}
                  className="mt-0.5 rounded-sm border-card-border text-light-secondary focus:ring-light-secondary"
                />
                <span className="font-body text-body-md text-light-on-surface">
                  <strong>I confirm I am 18 years or older.</strong> I understand minors are
                  strictly prohibited.
                </span>
              </label>

              <label className="flex items-start gap-gutter-sm cursor-pointer p-gutter-sm rounded-sm border border-card-border bg-light-surface-container-lowest hover:bg-light-surface-container-low">
                <input
                  type="checkbox"
                  checked={confirmedRules}
                  onChange={(e) => setConfirmedRules(e.target.checked)}
                  className="mt-0.5 rounded-sm border-card-border text-light-secondary focus:ring-light-secondary"
                />
                <span className="font-body text-body-md text-light-on-surface">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
                  >
                    Terms of Service
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  , and{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('guidelines')}
                    className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
                  >
                    Community Guidelines
                  </button>
                  .
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-card-border">
              <button
                type="button"
                onClick={() => setUnderageBlocked(true)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface-variant border border-card-border hover:bg-light-error-container hover:text-light-on-error-container font-label text-label-md cursor-pointer whitespace-nowrap"
              >
                I am under 18
              </button>

              <button
                type="button"
                disabled={!canEnter}
                onClick={onVerified}
                className="px-gutter-xl py-gutter-sm rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer whitespace-nowrap hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Confirm 18+ &amp; Enter
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
