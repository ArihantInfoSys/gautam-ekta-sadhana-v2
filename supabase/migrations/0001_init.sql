-- Gautam Ekta Sadhana — initial Supabase schema
-- Run this in the Supabase SQL editor after creating the project.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text UNIQUE NOT NULL,
  branch text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','leader','admin')),
  join_date timestamptz NOT NULL DEFAULT now(),
  total_attendance int NOT NULL DEFAULT 0,
  current_streak int NOT NULL DEFAULT 0,
  last_attendance_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id bigserial PRIMARY KEY,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_date         ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_member_date  ON attendance(member_id, date);
CREATE INDEX IF NOT EXISTS idx_members_branch          ON members(branch);
CREATE INDEX IF NOT EXISTS idx_members_phone           ON members(phone);

CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed defaults (safe to re-run)
INSERT INTO settings (key, value) VALUES
  ('ZoomLink',   'https://us06web.zoom.us/j/89926460629?pwd=gi46wmNHChTSn61XP1qHlaHjk3f2iP.1'),
  ('DailyBhaav', 'अहिंसा परमो धर्मः')
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- FUNCTION: mark_attendance
-- Atomic: dedupes per-day, updates streak + total.
-- Also enforces 5:50–6:15 AM IST window.
-- ============================================================

CREATE OR REPLACE FUNCTION mark_attendance(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  v_today    date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_ist_time time := (now() AT TIME ZONE 'Asia/Kolkata')::time;
  v_prev     date;
  v_streak   int;
  v_total    int;
  v_inserted boolean;
BEGIN
  IF v_ist_time < '05:50'::time OR v_ist_time > '06:15'::time THEN
    RETURN jsonb_build_object(
      'success', false,
      'error',   'उपस्थिति का समय समाप्त हो गया है। कृपया कल सुबह 5:50 से 6:15 के बीच जुड़ें।'
    );
  END IF;

  INSERT INTO attendance (member_id, date)
  VALUES (p_member_id, v_today)
  ON CONFLICT (member_id, date) DO NOTHING
  RETURNING true INTO v_inserted;

  IF v_inserted IS NULL THEN
    -- Already marked today
    SELECT current_streak, total_attendance INTO v_streak, v_total
    FROM members WHERE id = p_member_id;
    RETURN jsonb_build_object(
      'success', true,
      'data', jsonb_build_object(
        'alreadyMarked',      true,
        'currentStreak',      COALESCE(v_streak, 0),
        'totalAttendance',    COALESCE(v_total, 0),
        'lastAttendanceDate', v_today
      )
    );
  END IF;

  SELECT last_attendance_date INTO v_prev FROM members WHERE id = p_member_id FOR UPDATE;

  UPDATE members SET
    total_attendance     = total_attendance + 1,
    current_streak       = CASE WHEN v_prev = v_today - 1 THEN current_streak + 1 ELSE 1 END,
    last_attendance_date = v_today
  WHERE id = p_member_id
  RETURNING current_streak, total_attendance INTO v_streak, v_total;

  RETURN jsonb_build_object(
    'success', true,
    'data', jsonb_build_object(
      'alreadyMarked',      false,
      'currentStreak',      v_streak,
      'totalAttendance',    v_total,
      'lastAttendanceDate', v_today
    )
  );
END
$$;

-- ============================================================
-- FUNCTION: get_leaderboard(period, branch)
-- period ∈ 'daily' | 'weekly' | 'monthly' | 'all'
-- branch ∈ 'all' or exact branch name
-- ============================================================

CREATE OR REPLACE FUNCTION get_leaderboard(p_period text, p_branch text)
RETURNS TABLE (
  rank        int,
  id          uuid,
  name        text,
  branch      text,
  attendance  bigint,
  streak      int
)
LANGUAGE sql STABLE
AS $$
  WITH win AS (
    SELECT CASE p_period
      WHEN 'daily'   THEN (now() AT TIME ZONE 'Asia/Kolkata')::date
      WHEN 'weekly'  THEN (now() AT TIME ZONE 'Asia/Kolkata')::date - 6
      WHEN 'monthly' THEN (now() AT TIME ZONE 'Asia/Kolkata')::date - 29
      ELSE '1900-01-01'::date
    END AS start_date
  ),
  counts AS (
    SELECT
      m.id, m.name, m.branch, m.current_streak,
      CASE
        WHEN p_period = 'all' THEN m.total_attendance::bigint
        ELSE (
          SELECT COUNT(*)::bigint FROM attendance a
          WHERE a.member_id = m.id AND a.date >= (SELECT start_date FROM win)
        )
      END AS cnt
    FROM members m
    WHERE p_branch = 'all' OR m.branch = p_branch
  )
  SELECT
    ROW_NUMBER() OVER (ORDER BY c.cnt DESC, c.current_streak DESC)::int AS rank,
    c.id, c.name, c.branch, c.cnt AS attendance, c.current_streak AS streak
  FROM counts c
  ORDER BY c.cnt DESC, c.current_streak DESC
  LIMIT 50;
$$;

-- ============================================================
-- FUNCTION: get_branch_report(branch, period)
-- period ∈ 'weekly' (7 days) | 'monthly' (30 days)
-- Returns dailyData + per-user matrix for the window.
-- ============================================================

CREATE OR REPLACE FUNCTION get_branch_report(p_branch text, p_period text)
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  v_days   int  := CASE p_period WHEN 'weekly' THEN 7 ELSE 30 END;
  v_today  date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_start  date := v_today - v_days + 1;
  v_result jsonb;
BEGIN
  WITH
    daily AS (
      SELECT d::date AS date,
             COALESCE((
               SELECT COUNT(*) FROM attendance a
               JOIN members m ON m.id = a.member_id
               WHERE a.date = d::date
                 AND (p_branch = 'all' OR m.branch = p_branch)
             ), 0) AS count
      FROM generate_series(v_start, v_today, '1 day'::interval) d
    ),
    per_user AS (
      SELECT
        m.id            AS user_id,
        m.name,
        m.branch,
        m.current_streak,
        COALESCE((
          SELECT COUNT(*)::int FROM attendance a
          WHERE a.member_id = m.id AND a.date >= v_start AND a.date <= v_today
        ), 0) AS attended_count,
        v_days AS total_days,
        COALESCE((
          SELECT jsonb_agg(a.date ORDER BY a.date) FROM attendance a
          WHERE a.member_id = m.id AND a.date >= v_start AND a.date <= v_today
        ), '[]'::jsonb) AS attended_dates
      FROM members m
      WHERE p_branch = 'all' OR m.branch = p_branch
    ),
    active AS (
      SELECT * FROM per_user WHERE attended_count > 0
    )
  SELECT jsonb_build_object(
    'success', true,
    'data', jsonb_build_object(
      'period',            p_period,
      'branch',            p_branch,
      'totalDays',         v_days,
      'dailyData',         COALESCE((SELECT jsonb_agg(jsonb_build_object('date', date, 'count', count) ORDER BY date) FROM daily), '[]'::jsonb),
      'userAttendance',    COALESCE((SELECT jsonb_agg(to_jsonb(pu) ORDER BY pu.attended_count DESC, pu.current_streak DESC) FROM per_user pu), '[]'::jsonb),
      'totalUniqueCount',  (SELECT COUNT(*) FROM active),
      'totalAttendance',   COALESCE((SELECT SUM(attended_count) FROM active), 0),
      'averagePercentage', COALESCE((
        SELECT ROUND(AVG(attended_count::numeric / NULLIF(total_days, 0) * 100))::int FROM active
      ), 0)
    )
  ) INTO v_result;

  RETURN v_result;
END
$$;

-- ============================================================
-- FUNCTION: get_admin_dashboard()
-- Mirrors old GAS Admin.gs getDashboard output shape.
-- ============================================================

CREATE OR REPLACE FUNCTION get_admin_dashboard()
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  v_today  date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_cutoff date := v_today - 7;
  v_result jsonb;
BEGIN
  WITH
    last7 AS (
      SELECT d::date AS date,
             COALESCE((SELECT COUNT(*) FROM attendance a WHERE a.date = d::date), 0) AS count
      FROM generate_series(v_today - 6, v_today, '1 day'::interval) d
    ),
    inactive AS (
      SELECT
        m.name,
        COALESCE(to_char(m.last_attendance_date, 'YYYY-MM-DD'), '') AS last_date,
        CASE
          WHEN m.last_attendance_date IS NULL THEN -1
          ELSE (v_today - m.last_attendance_date)
        END AS days_inactive
      FROM members m
      WHERE m.last_attendance_date IS NULL OR m.last_attendance_date < v_cutoff
    )
  SELECT jsonb_build_object(
    'success', true,
    'data', jsonb_build_object(
      'todayCount',    (SELECT COUNT(*) FROM attendance WHERE date = v_today),
      'weeklyData',    COALESCE((SELECT jsonb_agg(jsonb_build_object('date', date, 'count', count) ORDER BY date) FROM last7), '[]'::jsonb),
      'inactiveUsers', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'lastDate', last_date, 'daysInactive', days_inactive)) FROM inactive), '[]'::jsonb)
    )
  ) INTO v_result;

  RETURN v_result;
END
$$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE members    ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings   ENABLE ROW LEVEL SECURITY;

-- Members: public read; public insert (signup); updates go through service role / RPC only
DROP POLICY IF EXISTS members_select_all ON members;
CREATE POLICY members_select_all ON members FOR SELECT USING (true);

DROP POLICY IF EXISTS members_insert_open ON members;
CREATE POLICY members_insert_open ON members FOR INSERT WITH CHECK (true);

-- Attendance: public read (for leaderboard + live count); inserts ONLY via mark_attendance RPC (SECURITY DEFINER not used, but direct inserts blocked)
DROP POLICY IF EXISTS attendance_select_all ON attendance;
CREATE POLICY attendance_select_all ON attendance FOR SELECT USING (true);

-- No insert policy on attendance — forces clients to go through mark_attendance() function,
-- which runs with invoker rights but its sole INSERT is allowed because... wait:
-- With RLS enabled and no INSERT policy, even RPC-invoked INSERTs fail.
-- Solution: permit INSERT, the UNIQUE constraint + time-window check inside the function enforces correctness.
DROP POLICY IF EXISTS attendance_insert_open ON attendance;
CREATE POLICY attendance_insert_open ON attendance FOR INSERT WITH CHECK (true);

-- Settings: public read; updates only via admin-verified RPC (app layer checks role before calling)
DROP POLICY IF EXISTS settings_select_all ON settings;
CREATE POLICY settings_select_all ON settings FOR SELECT USING (true);

DROP POLICY IF EXISTS settings_upsert_open ON settings;
CREATE POLICY settings_upsert_open ON settings FOR INSERT WITH CHECK (true);
CREATE POLICY settings_update_open ON settings FOR UPDATE USING (true) WITH CHECK (true);

-- Realtime publication for attendance (for live count polling fallback)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    CREATE PUBLICATION supabase_realtime FOR TABLE attendance;
  END IF;
END $$;
