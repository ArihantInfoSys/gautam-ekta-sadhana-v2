// supabase.ts - Supabase client singleton
// Env vars required (set in .env.local + Vercel project settings):
//   NEXT_PUBLIC_SUPABASE_URL
//   NEXT_PUBLIC_SUPABASE_ANON_KEY

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // Soft warning — lets the app build even if env vars are missing locally.
  // Runtime calls will fail clearly.
  // eslint-disable-next-line no-console
  console.warn(
    "[supabase] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY not set — API calls will fail."
  );
}

export const supabase: SupabaseClient = createClient(
  url ?? "https://placeholder.supabase.co",
  anonKey ?? "placeholder-anon-key",
  {
    auth: {
      // We use custom phone-based auth (no Supabase Auth), so disable session storage.
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

// ─── DB row types (match schema in supabase/migrations/0001_init.sql) ────────

export interface MemberRow {
  id: string;
  name: string;
  phone: string;
  branch: string;
  role: "member" | "leader" | "admin";
  join_date: string;
  total_attendance: number;
  current_streak: number;
  last_attendance_date: string | null;
  created_at: string;
}

export interface AttendanceRow {
  id: number;
  member_id: string;
  date: string;
  created_at: string;
}

export interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}

/** IST today as YYYY-MM-DD. */
export function todayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
