-- ============================================================================
-- Trust & Safety + India IT Rules, 2021 Compliance Schema (Supabase / Postgres)
-- Implements:
--   1. reports            (1-click abuse reports + 180-day evidence retention)
--   2. banned_users       (automated temp ban, shadowban, permanent ban)
--   3. grievance_tickets  (IT Rules 2021 Rule 3(2) Grievance Officer intake)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Abuse Reports Table (Rule 3(1)(g) 180-Day Evidence Preservation)
--    Normal un-reported chats remain strictly ephemeral in RAM and are NEVER
--    inserted into this table.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id                    TEXT NOT NULL,
  mode                       TEXT NOT NULL CHECK (mode IN ('text', 'video', 'college', 'unmoderated')),
  medium                     TEXT NOT NULL CHECK (medium IN ('text', 'video')),
  category                   TEXT NOT NULL CHECK (category IN (
                               'abuse_harassment',
                               'nudity_explicit',
                               'spam_bot',
                               'underage_user'
                             )),
  details                    TEXT DEFAULT '',
  reporter_ip_hash           TEXT NOT NULL,
  reported_ip_hash           TEXT NOT NULL,
  reporter_fingerprint_hash  TEXT NOT NULL,
  reported_fingerprint_hash  TEXT NOT NULL,
  reported_user_agent        TEXT DEFAULT '',
  shared_interests           TEXT[] NOT NULL DEFAULT '{}',
  transcript                 JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_status              TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN (
                               'pending', 'reviewed_action_taken', 'reviewed_dismissed', 'escalated_lea'
                             )),
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  retain_until               TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '180 days'),
  CONSTRAINT reports_minimum_180d_retention CHECK (retain_until >= created_at + INTERVAL '180 days')
);

CREATE INDEX IF NOT EXISTS idx_reports_reported_ip_hash ON public.reports (reported_ip_hash);
CREATE INDEX IF NOT EXISTS idx_reports_reported_fp_hash ON public.reports (reported_fingerprint_hash);
CREATE INDEX IF NOT EXISTS idx_reports_category_status ON public.reports (category, review_status);
CREATE INDEX IF NOT EXISTS idx_reports_retain_until ON public.reports (retain_until);

-- ----------------------------------------------------------------------------
-- 2. Automated Ban / Shadowban Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.banned_users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash  TEXT NOT NULL,
  identifier_type  TEXT NOT NULL CHECK (identifier_type IN ('ip', 'fingerprint')),
  ban_type         TEXT NOT NULL CHECK (ban_type IN ('shadowbanned', 'temp_banned', 'perm_banned')),
  reason           TEXT NOT NULL,
  strike_count     INTEGER NOT NULL DEFAULT 1 CHECK (strike_count >= 1),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at       TIMESTAMPTZ NULL, -- NULL indicates permanent ban
  CONSTRAINT unique_identifier_ban UNIQUE (identifier_hash, identifier_type)
);

CREATE INDEX IF NOT EXISTS idx_banned_users_lookup ON public.banned_users (identifier_hash, expires_at);

-- ----------------------------------------------------------------------------
-- 3. India IT Rules, 2021 Grievance Officer Intake Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.grievance_tickets (
  ticket_id          TEXT PRIMARY KEY,
  complainant_name   TEXT NOT NULL,
  complainant_email  TEXT NOT NULL,
  category           TEXT NOT NULL CHECK (category IN (
                       'non_consensual_intimate',
                       'impersonation',
                       'csam_minor_safety',
                       'harassment_defamation',
                       'privacy_data',
                       'other'
                     )),
  reference_id       TEXT NULL,
  description        TEXT NOT NULL,
  sla_hours          INTEGER NOT NULL DEFAULT 72,
  status             TEXT NOT NULL DEFAULT 'acknowledged' CHECK (status IN (
                       'acknowledged', 'in_review', 'resolved', 'escalated'
                     )),
  submitted_ip_hash  TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  retain_until       TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '180 days')
);

CREATE INDEX IF NOT EXISTS idx_grievance_status_sla ON public.grievance_tickets (status, sla_hours, created_at);

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security (Strict Server / Service-Role Only Access)
--    Prevents anonymous browser clients from reading transcripts or bans.
-- ----------------------------------------------------------------------------
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banned_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievance_tickets ENABLE ROW LEVEL SECURITY;

-- No public anon/authenticated policies: only the backend service_role key can
-- insert/read compliance records.

-- ----------------------------------------------------------------------------
-- 5. Scheduled Cleanup Function (Purge ONLY records past 180-day retention)
--    Run weekly via pg_cron or Supabase Edge Function.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_expired_compliance_records()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER := 0;
  d1 INTEGER := 0;
  d2 INTEGER := 0;
BEGIN
  DELETE FROM public.reports WHERE retain_until < NOW();
  GET DIAGNOSTICS d1 = ROW_COUNT;

  DELETE FROM public.grievance_tickets WHERE retain_until < NOW() AND status = 'resolved';
  GET DIAGNOSTICS d2 = ROW_COUNT;

  DELETE FROM public.banned_users WHERE expires_at IS NOT NULL AND expires_at < NOW();

  deleted_count := d1 + d2;
  RETURN deleted_count;
END;
$$;
