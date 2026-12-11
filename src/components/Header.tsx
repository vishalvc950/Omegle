import React from 'react';

interface HeaderProps {
  onlineCount: number;
  isChatView: boolean;
  onGoHome: () => void;
  onOpenCollege: () => void;
  onOpenFeedback: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onlineCount,
  isChatView,
  onGoHome,
  onOpenCollege,
  onOpenFeedback,
}) => {
  return (
    <header className="w-full bg-light-surface-container-lowest border-b border-card-border">
      {/* Desktop Header */}
      <div className="hidden md:flex max-w-5xl mx-auto px-gutter-xl py-gutter-md items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-gutter-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-secondary rounded-sm cursor-pointer text-left"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary-container text-light-on-primary-container shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                forum
              </span>
            </span>
            <span className="font-display text-display-lg text-light-primary-container tracking-tight whitespace-nowrap shrink-0">
              omegle
            </span>
          </button>
          <span className="font-headline text-headline-md text-light-on-surface-variant pl-gutter-sm border-l border-card-border whitespace-nowrap shrink-0">
            Talk to strangers!
          </span>
        </div>

        <div className="flex items-center gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-card-border">
            <span className="w-2 h-2 rounded-full bg-online-green shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-on-surface tabular-nums whitespace-nowrap shrink-0">
              {onlineCount.toLocaleString()} online now
            </span>
          </div>
          <nav aria-label="Header utilities" className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={onOpenCollege}
              className="font-label text-label-md text-light-secondary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              College chat
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="font-label text-label-md text-light-secondary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Feedback
            </button>
          </nav>
        </div>
      </div>

      {/* Mobile Header */}
      <div
        className={`flex md:hidden px-gutter-lg ${
          isChatView ? 'py-gutter-sm' : 'py-gutter-md'
        } items-center justify-between gap-gutter-sm`}
      >
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-gutter-sm cursor-pointer text-left"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-light-primary-container text-light-on-primary-container shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              forum
            </span>
          </span>
          {isChatView ? (
            <span className="font-display text-display-lg-mobile text-light-primary-container leading-none whitespace-nowrap shrink-0">
              omegle
            </span>
          ) : (
            <div className="flex flex-col">
              <span className="font-display text-display-lg-mobile text-light-primary-container leading-none whitespace-nowrap shrink-0">
                omegle
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
                Talk to strangers!
              </span>
            </div>
          )}
        </button>

        <div className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low border border-card-border shrink-0">
          <span className="w-2 h-2 rounded-full bg-online-green shrink-0" aria-hidden="true" />
          <span className="font-label text-label-sm text-light-on-surface tabular-nums whitespace-nowrap shrink-0">
            {onlineCount.toLocaleString()} online
          </span>
        </div>
      </div>
    </header>
  );
};
