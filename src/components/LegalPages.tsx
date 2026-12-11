import React, { useState } from 'react';

export type LegalPageType = 'terms' | 'privacy' | 'guidelines' | 'grievance';

interface LegalPagesProps {
  activePage: LegalPageType;
  onSelectPage: (page: LegalPageType) => void;
  onClose: () => void;
}

const LEGAL_TABS: Array<{ id: LegalPageType; label: string }> = [
  { id: 'terms', label: 'Terms of Service' },
  { id: 'guidelines', label: 'Community Guidelines' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'grievance', label: 'Grievance Officer' },
];

export const LegalPages: React.FC<LegalPagesProps> = ({
  activePage,
  onSelectPage,
  onClose,
}) => {
  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg md:px-gutter-xl md:py-gutter-xl flex flex-col gap-gutter-lg">
      <div className="bg-light-surface-container-lowest border border-card-border rounded-lg shadow-sm overflow-hidden flex flex-col">
        {/* Top Legal Bar + Tab Navigation */}
        <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-card-border flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {LEGAL_TABS.map((tab) => {
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectPage(tab.id)}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md border transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-notice-bg text-light-on-secondary-container border-notice-border'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-card-border hover:bg-light-surface-container'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-secondary border border-card-border hover:bg-notice-bg font-label text-label-md cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Chat</span>
          </button>
        </div>

        {/* Document Body */}
        <div className="p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          {activePage === 'terms' && <TermsContent onOpenGrievance={() => onSelectPage('grievance')} />}
          {activePage === 'guidelines' && <GuidelinesContent onOpenGrievance={() => onSelectPage('grievance')} />}
          {activePage === 'privacy' && <PrivacyContent onOpenGrievance={() => onSelectPage('grievance')} />}
          {activePage === 'grievance' && <GrievanceOfficerContent />}
        </div>
      </div>
    </main>
  );
};

const TermsContent: React.FC<{ onOpenGrievance: () => void }> = ({ onOpenGrievance }) => (
  <article className="flex flex-col gap-gutter-md">
    <div className="flex flex-col gap-gutter-xs border-b border-card-border pb-gutter-md">
      <h1 className="font-headline text-headline-lg text-light-on-surface">
        Terms of Service &amp; Intermediary Compliance Notice
      </h1>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Effective Date: 2026 · Applicable under the Information Technology Act, 2000 &amp; IT
        (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 (India)
      </p>
    </div>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        1. Strict 18+ Eligibility &amp; Prohibition of Minors
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        You must be at least <strong>18 years of age</strong> to access or use this platform.
        Individuals under 18 are strictly prohibited in accordance with India&apos;s Digital
        Personal Data Protection Act, 2023 and child protection statutes (including POCSO). Any
        account or session suspected of involving a minor is immediately terminated and permanently
        blocked.
      </p>
    </section>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        2. Prohibited Content (Section 67 IT Act &amp; Rule 3(1)(b) IT Rules, 2021)
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        Users shall not host, display, transmit, or broadcast any message, audio, or video stream
        that:
      </p>
      <ul className="list-disc pl-gutter-xl flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface">
        <li>
          Is obscene, pornographic, paedophilic, invasive of bodily privacy, or depicts sexually
          explicit acts prohibited under <strong>Sections 67, 67A, and 67B of the IT Act, 2000</strong>.
        </li>
        <li>
          Involves child sexual abuse material (CSAM), grooming, or any harm to minors.
        </li>
        <li>
          Is defamatory, harassing, hateful, racially or ethnically objectionable, or encourages
          violence, self-harm, or unlawful activity under <strong>Rule 3(1)(b)</strong>.
        </li>
        <li>
          Impersonates another person, shares non-consensual intimate imagery (NCII), distributes
          phishing links, malware, spam, or unsolicited personal contact details/phone numbers.
        </li>
        <li>
          Threatens the unity, integrity, defence, security, or sovereignty of India, public order,
          or incites any cognizable offence.
        </li>
      </ul>
    </section>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        3. Automated Moderation, Enforcement &amp; Bans
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        To enforce safety, real-time automated filters scan messages for CSAM keywords, slurs,
        phishing links, and unsolicited contact info prior to transmission. Users who trigger safety
        filters, flood chats, or receive abuse reports are subject to automatic shadowbanning,
        temporary 24-hour bans, or permanent bans linked to salted IP and browser fingerprint
        hashes.
      </p>
    </section>

    <div className="p-gutter-md rounded-sm bg-notice-bg border border-notice-border flex flex-wrap items-center justify-between gap-gutter-sm">
      <p className="font-body text-body-sm text-light-on-secondary-container">
        Need to report a statutory violation, impersonation, or takedown request under IT Rules
        2021?
      </p>
      <button
        type="button"
        onClick={onOpenGrievance}
        className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-secondary border border-notice-border hover:brightness-95 font-label text-label-md cursor-pointer whitespace-nowrap"
      >
        Contact Grievance Officer
      </button>
    </div>
  </article>
);

const GuidelinesContent: React.FC<{ onOpenGrievance: () => void }> = ({ onOpenGrievance }) => (
  <article className="flex flex-col gap-gutter-md">
    <div className="flex flex-col gap-gutter-xs border-b border-card-border pb-gutter-md">
      <h1 className="font-headline text-headline-lg text-light-on-surface">
        Community Guidelines &amp; Zero-Tolerance Safety Rules
      </h1>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Designed to keep anonymous 1-on-1 conversations respectful, legal, and free from abuse.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
      <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-md text-light-on-surface">Keep Video &amp; Text Clean</h2>
        <p className="font-body text-body-md text-light-on-surface">
          Nudity, explicit sexual acts, flashing, and obscene behavior are strictly banned across
          both text and video chats under Section 67 / 67A of the IT Act.
        </p>
      </div>
      <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-md text-light-on-surface">Zero Tolerance for Minors</h2>
        <p className="font-body text-body-md text-light-on-surface">
          If you suspect a stranger is under 18, use the 1-Click <strong>Report &amp; Block</strong>{' '}
          button immediately and choose <em>Underage User</em>. The session ends instantly and the
          identifier is permanently blocked pending review.
        </p>
      </div>
      <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-md text-light-on-surface">No Phishing, Spam, or Doxxing</h2>
        <p className="font-body text-body-md text-light-on-surface">
          External links, phone numbers, WhatsApp/Telegram/Instagram/Snapchat handles, and rapid
          message flooding are automatically blocked by server-side safety middleware.
        </p>
      </div>
      <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-md text-light-on-surface">Use 1-Click Report &amp; Esc</h2>
        <p className="font-body text-body-md text-light-on-surface">
          Press <strong>Esc</strong> twice (or click Stop → Really?) to exit any conversation
          immediately, or click <strong>Report</strong> to disconnect, block re-matching, and
          preserve evidence for moderation review.
        </p>
      </div>
    </div>

    <div className="flex justify-end">
      <button
        type="button"
        onClick={onOpenGrievance}
        className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
      >
        Escalate an urgent safety complaint to our Grievance Officer →
      </button>
    </div>
  </article>
);

const PrivacyContent: React.FC<{ onOpenGrievance: () => void }> = ({ onOpenGrievance }) => (
  <article className="flex flex-col gap-gutter-md">
    <div className="flex flex-col gap-gutter-xs border-b border-card-border pb-gutter-md">
      <h1 className="font-headline text-headline-lg text-light-on-surface">
        Privacy Policy &amp; Data Retention Schedule
      </h1>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Transparent disclosure of ephemeral chats, salted technical hashes, and Rule 3(1)(g)
        180-day evidence preservation.
      </p>
    </div>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        1. Ephemeral Un-Reported Chats
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        No registration, email, or phone number is required to chat. During an active session, a
        transient message buffer is held strictly in server memory (RAM) solely to enable 1-click
        abuse reporting. When a normal, un-reported chat ends, this buffer is{' '}
        <strong>immediately and permanently erased</strong>.
      </p>
    </section>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        2. Transient Session Data &amp; Salted Technical Hashes
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        We do not store plaintext IP addresses in our abuse or ban logs. Instead, the server
        computes one-way <strong>HMAC-SHA256 salted hashes</strong> of the connecting IP address
        and a minimal browser session fingerprint. These hashes are used exclusively to enforce
        anti-spam rate limits, prevent re-matching with blocked users, and block repeat offenders.
        Your optional interest tags and 18+ confirmation timestamp are stored locally in your
        browser&apos;s <code>localStorage</code> and can be cleared anytime.
      </p>
    </section>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        3. Mandatory 180-Day Retention for Reported Abuse (Rule 3(1)(g), IT Rules 2021)
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        When a user submits a <strong>1-Click Report</strong> or a formal{' '}
        <strong>Grievance Ticket</strong>, we preserve the reported chat transcript, report
        category, timestamps, room ID, user-agent string, and salted IP/fingerprint hashes securely
        for a statutory minimum of <strong>180 days</strong> (<code>retain_until = created_at +
        180 days</code>) in compliance with Rule 3(1)(g) of the IT Rules, 2021, for Trust &amp;
        Safety investigation and lawful requests from authorized Indian law enforcement agencies.
        Records are automatically purged once the 180-day statutory period expires unless subject to
        an active legal hold.
      </p>
    </section>

    <section className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        4. Your Rights &amp; Data Protection Contact
      </h2>
      <p className="font-body text-body-md text-light-on-surface">
        For questions about privacy, data correction, or grievance redressal under the DPDP Act,
        please contact our{' '}
        <button
          type="button"
          onClick={onOpenGrievance}
          className="text-light-secondary underline hover:text-light-tertiary cursor-pointer"
        >
          Grievance Officer
        </button>
        .
      </p>
    </section>
  </article>
);

const GrievanceOfficerContent: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<
    | 'non_consensual_intimate'
    | 'impersonation'
    | 'csam_minor_safety'
    | 'harassment_defamation'
    | 'privacy_data'
    | 'other'
  >('harassment_defamation');
  const [referenceId, setReferenceId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    ticketId: string;
    slaHours: number;
    acknowledgedAt: string;
    retainUntil: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError('Please enter your full name and email address.');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please provide at least 15 characters describing your complaint.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/grievance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          referenceId: referenceId.trim(),
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not submit grievance request.');
      } else {
        setReceipt({
          ticketId: data.ticketId,
          slaHours: data.slaHours,
          acknowledgedAt: data.acknowledgedAt,
          retainUntil: data.retainUntil,
        });
        setName('');
        setEmail('');
        setReferenceId('');
        setDescription('');
      }
    } catch {
      setError('Network error submitting grievance. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs border-b border-card-border pb-gutter-md">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Grievance Officer &amp; Statutory Takedown Desk (India)
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Published pursuant to Rule 3(2) of the Information Technology (Intermediary Guidelines and
          Digital Media Ethics Code) Rules, 2021.
        </p>
      </div>

      {/* Public Grievance Officer Contact Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <div className="p-gutter-md rounded-sm bg-notice-bg border border-notice-border flex flex-col gap-gutter-xs text-light-on-secondary-container">
          <h2 className="font-title text-title-md">Designated Grievance Officer (India)</h2>
          <p className="font-body text-body-md">
            <strong>Name:</strong> Compliance &amp; Grievance Redressal Officer
          </p>
          <p className="font-body text-body-md">
            <strong>Email:</strong>{' '}
            <a
              href="mailto:grievance-india@omegle-safety.example"
              className="underline font-medium"
            >
              grievance-india@omegle-safety.example
            </a>
          </p>
          <p className="font-body text-body-sm">
            <strong>Jurisdiction:</strong> Resident Grievance Desk, Bengaluru, Karnataka, India
          </p>
          <p className="font-body text-body-sm">
            <strong>Hours:</strong> Mon–Sat, 09:00–18:00 IST (24×7 emergency triage for NCII &amp;
            child safety)
          </p>
        </div>

        {/* Statutory SLA Timelines */}
        <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-card-border flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-light-on-surface">
            Statutory Response Timelines
          </h2>
          <div className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface">
            <div className="flex items-center justify-between gap-gutter-sm border-b border-card-border pb-gutter-xs">
              <span>Complaint acknowledgement</span>
              <strong className="tabular-nums shrink-0">Within 24 hours</strong>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm border-b border-card-border pb-gutter-xs">
              <span>NCII / impersonation / CSAM takedown (Rule 3(2)(b))</span>
              <strong className="tabular-nums text-light-primary shrink-0">Within 24 hours</strong>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm border-b border-card-border pb-gutter-xs">
              <span>Other unlawful content removal (Rule 3(1)(b))</span>
              <strong className="tabular-nums shrink-0">Within 72 hours</strong>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm">
              <span>Final grievance disposal</span>
              <strong className="tabular-nums shrink-0">Within 15 days</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Live Grievance Intake Form */}
      <section className="flex flex-col gap-gutter-md pt-gutter-md border-t border-card-border">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-light-on-surface">
            Submit a Grievance or Takedown Request
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Every complaint generates an immediate statutory acknowledgement ticket ID and preserves
            associated records for 180 days.
          </p>
        </div>

        {receipt ? (
          <div className="p-gutter-lg rounded-sm bg-notice-bg border border-notice-border text-light-on-secondary-container flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-md text-online-green" aria-hidden="true">
                check_circle
              </span>
              <h3 className="font-title text-title-md">
                Grievance Acknowledged — Ticket {receipt.ticketId}
              </h3>
            </div>
            <p className="font-body text-body-md">
              Your complaint has been logged with our Grievance Officer desk. Target statutory
              action window: <strong>{receipt.slaHours} hours</strong>.
            </p>
            <p className="font-body text-body-sm tabular-nums">
              Logged at: {new Date(receipt.acknowledgedAt).toLocaleString()} · Evidence preserved
              until: {new Date(receipt.retainUntil).toLocaleDateString()} (180 days)
            </p>
            <div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-secondary border border-notice-border font-label text-label-md cursor-pointer"
              >
                Submit another request
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Full Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Email Address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Complaint Category *
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              >
                <option value="non_consensual_intimate">
                  Non-Consensual Intimate Imagery (24h Emergency SLA)
                </option>
                <option value="impersonation">Impersonation / Morphed Content (24h SLA)</option>
                <option value="csam_minor_safety">Child Safety / Underage User (24h SLA)</option>
                <option value="harassment_defamation">Harassment / Defamation / Abuse (72h SLA)</option>
                <option value="privacy_data">Privacy / DPDP Data Request (72h SLA)</option>
                <option value="other">Other Violation under IT Rules 2021</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Report Reference ID (optional)
              </span>
              <input
                type="text"
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
                placeholder="e.g., report UUID from chat"
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Incident Details &amp; Requested Action *
              </span>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include approximate date/time (IST), chat mode, and details of the violation..."
                className="w-full px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-low text-light-on-surface border border-card-border focus:border-light-secondary text-body-md font-body"
              />
            </label>

            {error && (
              <p className="md:col-span-2 font-body text-body-sm text-light-error">{error}</p>
            )}

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-gutter-xl py-gutter-sm rounded-md bg-gradient-to-b from-light-tertiary to-light-secondary text-light-on-secondary border border-light-secondary font-label text-label-md cursor-pointer hover:brightness-105 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Grievance Ticket'}
              </button>
            </div>
          </form>
        )}
      </section>
    </article>
  );
};
