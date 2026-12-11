import React, { useState } from 'react';
import type { ChatMode } from '../types/chat';
import type { LegalPageType } from './LegalPages';

interface HomeViewProps {
  interests: string[];
  onAddInterest: (rawValue: string) => void;
  onRemoveInterest: (tag: string) => void;
  onSelectMode: (mode: ChatMode) => void;
  onOpenInfo: (type: LegalPageType) => void;
}

const SUGGESTED_INTERESTS = ['movies', 'anime', 'coding'];

export const HomeView: React.FC<HomeViewProps> = ({
  interests,
  onAddInterest,
  onRemoveInterest,
  onSelectMode,
  onOpenInfo,
}) => {
  const [inputValue, setInputValue] = useState('');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (inputValue.trim()) {
        onAddInterest(inputValue.replace(/,/g, ''));
        setInputValue('');
      }
    } else if (e.key === 'Backspace' && !inputValue && interests.length > 0) {
      onRemoveInterest(interests[interests.length - 1]);
    }
  };

  return (
    <>
      <main className="flex-1 w-full px-gutter-md py-gutter-lg md:px-gutter-xl md:py-gutter-xl flex flex-col items-center">
        <div className="w-full max-w-3xl bg-light-surface-container-lowest border border-card-border rounded-lg shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Desktop Mobile-Web Info Banner (order-1 on desktop, hidden or lower on mobile to match Stitch mobile) */}
          <div
            role="region"
            aria-label="Mobile web information"
            className="hidden md:flex items-start gap-gutter-md w-full px-gutter-lg py-gutter-md rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border"
          >
            <span
              className="material-symbols-outlined text-headline-md text-light-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              devices
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md">Works right in your browser</h2>
              <p className="font-body text-body-md">
                You don&apos;t need an app to use Omegle on your phone or tablet! The web site works
                great on mobile.
              </p>
            </div>
          </div>

          {/* Desktop Intro & Safety Copy */}
          <section className="hidden md:flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-light-on-surface text-pretty">
              <strong>Omegle (oh·meg·ull)</strong> is a great way to meet new friends. When you
              use Omegle, you are paired randomly with another person to talk one-on-one. If you
              prefer, you can add your interests and you&apos;ll be randomly paired with someone who
              selected some of the same interests.
            </p>
            <p className="font-body text-body-md text-light-on-surface text-pretty">
              To help you stay safe, chats are anonymous unless you tell someone who you are (not
              recommended!), and you can stop a chat at any time. See our{' '}
              <button
                type="button"
                onClick={() => onOpenInfo('terms')}
                className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => onOpenInfo('privacy')}
                className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
              >
                Privacy Policy
              </button>{' '}
              for more info. Omegle video chat is moderated, but no moderation is perfect. Users are
              solely responsible for their behavior while using Omegle.
            </p>
          </section>

          {/* Desktop Monitored Video / 18+ Banner */}
          <div
            id="guidelines"
            role="region"
            aria-label="Safety and age notice"
            className="hidden md:flex items-center justify-between gap-gutter-md w-full px-gutter-lg py-gutter-md rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border"
          >
            <div className="flex items-start gap-gutter-md">
              <span
                className="material-symbols-outlined text-headline-md text-light-primary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                shield
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-md">Video is monitored. Keep it clean</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  YOU MUST BE 18 OR OLDER TO USE OMEGLE. Leave Omegle immediately if you are under
                  18.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenInfo('guidelines')}
              className="shrink-0 px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-secondary border border-card-border hover:bg-notice-bg font-label text-label-md cursor-pointer whitespace-nowrap"
            >
              Guidelines
            </button>
          </div>

          {/* Primary Action Grid: Interests + Start Chatting */}
          <section
            aria-label="Start chatting"
            className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg md:gap-gutter-xl md:pt-gutter-sm md:border-t md:border-card-border items-start"
          >
            {/* Left on Desktop / Second on Mobile: Interests */}
            <div className="order-2 md:order-1 col-span-1 md:col-span-6 flex flex-col gap-gutter-sm md:gap-gutter-md pt-gutter-md md:pt-0 border-t md:border-t-0 border-card-border">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-light-on-surface">
                  What do you wanna talk about?
                </h2>
                <p className="hidden md:block font-body text-body-sm text-light-on-surface-variant">
                  Add interests to match with people who share them, or leave blank for random
                  pairing.
                </p>
              </div>

              {/* Interactive Interest Input Box */}
              <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-sm bg-light-surface-container-lowest border border-card-border focus-within:border-light-secondary focus-within:ring-1 focus-within:ring-light-secondary">
                {interests.length > 0 && (
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    {interests.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border"
                      >
                        <span className="font-label text-label-md">{tag}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveInterest(tag)}
                          aria-label={`Remove ${tag}`}
                          className="inline-flex items-center justify-center rounded-full hover:bg-light-surface-container-lowest p-0.5 text-light-on-secondary-container cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="sr-only font-label text-label-md">Add your interests</span>
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Add your interests (press Enter)"
                    className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface placeholder:text-light-on-surface-variant border border-card-border focus:border-light-secondary focus:ring-1 focus:ring-light-secondary text-body-md font-body"
                  />
                </label>
              </div>

              {/* Suggested Interests */}
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <span className="font-body text-body-sm text-light-on-surface-variant">Try:</span>
                {SUGGESTED_INTERESTS.map((tag) => {
                  const alreadyAdded = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => onAddInterest(tag)}
                      className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm border transition-colors duration-100 ease-out font-label text-label-md whitespace-nowrap ${
                        alreadyAdded
                          ? 'bg-notice-bg text-light-on-secondary-container border-notice-border opacity-70 cursor-default'
                          : 'bg-light-surface-container-low text-light-on-surface border-card-border hover:bg-notice-bg hover:border-notice-border cursor-pointer'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right on Desktop / First on Mobile: Start Chatting Modes */}
            <div className="order-1 md:order-2 col-span-1 md:col-span-6 flex flex-col items-center gap-gutter-md md:p-gutter-lg md:rounded-md md:bg-light-surface-container-low md:border md:border-card-border">
              <h1 className="font-headline md:font-title text-headline-md md:text-title-md text-light-on-surface text-center">
                Start chatting:
              </h1>

              <div className="grid grid-cols-2 md:flex md:items-center md:justify-center gap-gutter-md w-full">
                <button
                  type="button"
                  onClick={() => onSelectMode('text')}
                  className="md:flex-1 inline-flex items-center justify-center px-gutter-lg md:px-gutter-xl py-gutter-md rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary shadow-sm hover:brightness-105 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap"
                >
                  <span className="font-label text-label-lg">Text</span>
                </button>

                <span className="hidden md:inline font-body text-body-md text-light-on-surface-variant">
                  or
                </span>

                <button
                  type="button"
                  onClick={() => onSelectMode('video')}
                  className="md:flex-1 inline-flex items-center justify-center gap-gutter-xs md:gap-gutter-sm px-gutter-lg md:px-gutter-xl py-gutter-md rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary shadow-sm hover:brightness-105 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    videocam
                  </span>
                  <span className="font-label text-label-lg">Video</span>
                </button>
              </div>

              <div
                id="college-chat"
                className="hidden md:flex w-full pt-gutter-sm border-t border-card-border flex-col items-center gap-gutter-sm"
              >
                <button
                  type="button"
                  onClick={() => onSelectMode('college')}
                  className="w-full inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-secondary border border-card-border hover:bg-notice-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary transition-colors duration-100 ease-out cursor-pointer whitespace-nowrap"
                >
                  <span className="font-label text-label-md">College student chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('unmoderated')}
                  className="font-body text-body-sm text-light-secondary underline hover:text-light-tertiary cursor-pointer"
                >
                  Unmoderated section (18+ only)
                </button>
              </div>
            </div>
          </section>

          {/* Mobile Secondary Modes + Notices (matching Omegle_Home__Mobile_.html) */}
          <div className="flex md:hidden flex-col items-center gap-gutter-sm pt-gutter-sm border-t border-card-border">
            <button
              type="button"
              onClick={() => onSelectMode('college')}
              className="w-full inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-secondary border border-card-border hover:bg-notice-bg cursor-pointer font-label text-label-md"
            >
              College student chat
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('unmoderated')}
              className="font-body text-body-sm text-light-secondary underline cursor-pointer"
            >
              Unmoderated section (18+ only)
            </button>
          </div>

          <div
            role="region"
            aria-label="Safety and age notice"
            className="flex md:hidden items-start gap-gutter-sm w-full px-gutter-md py-gutter-md rounded-sm bg-notice-bg text-light-on-secondary-container border border-notice-border"
          >
            <span
              className="material-symbols-outlined text-headline-md text-light-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              shield
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md">Video is monitored. Keep it clean</h3>
              <p className="font-body text-body-sm">
                You must be 18 or older to use Omegle. Chats are anonymous unless you tell someone
                who you are.
              </p>
            </div>
          </div>

          <p className="block md:hidden font-body text-body-sm text-light-on-surface-variant text-pretty">
            Omegle (oh·meg·ull) pairs you randomly with another person to talk one-on-one. See our{' '}
            <button
              type="button"
              onClick={() => onOpenInfo('terms')}
              className="text-light-secondary underline cursor-pointer"
            >
              Terms of Service
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => onOpenInfo('privacy')}
              className="text-light-secondary underline cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      </main>

      {/* Classic Minimal Footer */}
      <footer className="w-full py-gutter-md md:py-gutter-lg px-gutter-lg md:px-gutter-xl border-t border-card-border bg-light-surface-container-low">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            <span className="md:hidden">© Omegle</span>
            <span className="hidden md:inline">© Omegle · Talk to strangers!</span>
          </p>
          <div className="flex flex-wrap items-center gap-gutter-md md:gap-gutter-lg">
            <button
              type="button"
              onClick={() => onOpenInfo('terms')}
              className="font-body text-body-sm text-light-secondary hover:underline cursor-pointer whitespace-nowrap"
            >
              <span className="md:hidden">Terms</span>
              <span className="hidden md:inline">Terms of Service</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('privacy')}
              className="font-body text-body-sm text-light-secondary hover:underline cursor-pointer whitespace-nowrap"
            >
              <span className="md:hidden">Privacy</span>
              <span className="hidden md:inline">Privacy Policy</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('guidelines')}
              className="font-body text-body-sm text-light-secondary hover:underline cursor-pointer whitespace-nowrap"
            >
              <span className="md:hidden">Guidelines</span>
              <span className="hidden md:inline">Community Guidelines</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('grievance')}
              className="font-body text-body-sm text-light-secondary hover:underline cursor-pointer whitespace-nowrap"
            >
              <span className="md:hidden">Grievance</span>
              <span className="hidden md:inline">Grievance Officer</span>
            </button>
          </div>
        </div>
      </footer>
    </>
  );
};
