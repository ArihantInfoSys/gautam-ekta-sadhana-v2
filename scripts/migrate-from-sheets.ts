/**
 * scripts/migrate-from-sheets.ts
 *
 * One-time import: pulls members + attendance from the existing Google Apps
 * Script deployment and writes them into the new Supabase project.
 *
 * Usage:
 *   1. Ensure the following env vars are set (in .env.local or shell):
 *        GAS_URL                         — Apps Script web app URL (v1)
 *        NEXT_PUBLIC_SUPABASE_URL        — Supabase project URL
 *        SUPABASE_SERVICE_ROLE_KEY       — service role key (NEVER commit)
 *   2. npx tsx scripts/migrate-from-sheets.ts
 *
 * Requires small additions to v1 Apps Script (Code.gs) to expose bulk export:
 *
 *   case 'exportAllMembers':    return jsonResponse({ success: true, data: exportMembers() });
 *   case 'exportAllAttendance': return jsonResponse({ success: true, data: exportAttendance() });
 *
 * with helpers in Utils.gs:
 *
 *   function exportMembers() {
 *     var s = getSheet('MEMBERS').getDataRange().getValues();
 *     var out = [];
 *     for (var i = 1; i < s.length; i++) {
 *       if (!s[i][0]) continue;
 *       out.push({
 *         id: String(s[i][0]),
 *         name: String(s[i][1]),
 *         phone: String(s[i][2]),
 *         joinDate: s[i][3] instanceof Date ? Utilities.formatDate(s[i][3],'Asia/Kolkata','yyyy-MM-dd HH:mm:ss') : String(s[i][3]),
 *         totalAttendance: Number(s[i][4]) || 0,
 *         currentStreak: Number(s[i][5]) || 0,
 *         lastAttendanceDate: s[i][6] instanceof Date ? Utilities.formatDate(s[i][6],'Asia/Kolkata','yyyy-MM-dd') : (String(s[i][6]) || null),
 *         role: String(s[i][7]) || 'member',
 *         branch: String(s[i][8]) || ''
 *       });
 *     }
 *     return out;
 *   }
 *
 *   function exportAttendance() {
 *     var s = getSheet('ATTENDANCE').getDataRange().getValues();
 *     var out = [];
 *     for (var i = 1; i < s.length; i++) {
 *       if (!s[i][0]) continue;
 *       var d = s[i][1];
 *       var dateStr = d instanceof Date ? Utilities.formatDate(d,'Asia/Kolkata','yyyy-MM-dd') : String(d).trim();
 *       out.push({ userId: String(s[i][0]), date: dateStr });
 *     }
 *     return out;
 *   }
 */

import { createClient } from "@supabase/supabase-js";

const GAS_URL = process.env.GAS_URL;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!GAS_URL || !SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    "[migrate] Missing env: GAS_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY"
  );
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

interface GASMember {
  id: string;
  name: string;
  phone: string;
  joinDate: string;
  totalAttendance: number;
  currentStreak: number;
  lastAttendanceDate: string | null;
  role: string;
  branch: string;
}

interface GASAttendance {
  userId: string;
  date: string;
}

async function gasGet<T>(action: string): Promise<T> {
  const url = new URL(GAS_URL!);
  url.searchParams.set("action", action);
  const res = await fetch(url.toString(), { redirect: "follow" });
  const body = (await res.json()) as { success: boolean; data: T; error?: string };
  if (!body.success) throw new Error(`[gas:${action}] ${body.error}`);
  return body.data;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function normalizeRole(r: string): "member" | "leader" | "admin" {
  const v = (r || "").toLowerCase().trim();
  return v === "leader" || v === "admin" ? v : "member";
}

async function migrateMembers() {
  const members = await gasGet<GASMember[]>("exportAllMembers");
  console.log(`[migrate] ${members.length} members from Sheets`);

  const rows = members.map((m) => ({
    id: m.id, // keep existing IDs so user localStorage still matches
    name: m.name,
    phone: m.phone,
    branch: m.branch || "",
    role: normalizeRole(m.role),
    join_date: m.joinDate || new Date().toISOString(),
    total_attendance: Number(m.totalAttendance) || 0,
    current_streak: Number(m.currentStreak) || 0,
    last_attendance_date: m.lastAttendanceDate || null,
  }));

  // Supabase requires UUID for `id`; if legacy IDs aren't UUIDs, drop and let DB gen new ones
  // (user localStorage will then force re-login, which is acceptable on cutover).
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const allUuid = rows.every((r) => uuidRe.test(r.id));
  const finalRows = allUuid ? rows : rows.map(({ id: _id, ...rest }) => rest);
  if (!allUuid) {
    console.warn("[migrate] Legacy member IDs are not UUIDs — generating new UUIDs. Users will need to re-login.");
  }

  for (const batch of chunk(finalRows, 100)) {
    const { error } = await sb.from("members").upsert(batch, { onConflict: "phone" });
    if (error) throw error;
  }
  console.log(`[migrate] upserted ${rows.length} members`);
}

async function migrateAttendance() {
  const att = await gasGet<GASAttendance[]>("exportAllAttendance");
  console.log(`[migrate] ${att.length} attendance rows from Sheets`);

  // Need current member_id map (phone → id) to translate legacy IDs
  const { data: members, error: mErr } = await sb.from("members").select("id, phone");
  if (mErr) throw mErr;

  // Legacy attendance rows may reference old IDs. Best-effort: skip any row whose
  // user_id isn't in current members table.
  const validIds = new Set((members || []).map((m) => m.id));
  const rows = att
    .filter((a) => validIds.has(a.userId) && /^\d{4}-\d{2}-\d{2}$/.test(a.date))
    .map((a) => ({ member_id: a.userId, date: a.date }));

  console.log(`[migrate] ${rows.length} attendance rows to insert (after filtering)`);
  for (const batch of chunk(rows, 500)) {
    const { error } = await sb.from("attendance").upsert(batch, {
      onConflict: "member_id,date",
      ignoreDuplicates: true,
    });
    if (error) throw error;
  }
  console.log(`[migrate] inserted attendance rows`);
}

async function main() {
  console.log("[migrate] starting…");
  await migrateMembers();
  await migrateAttendance();
  console.log("[migrate] done ✓");
}

main().catch((e) => {
  console.error("[migrate] FAILED:", e);
  process.exit(1);
});
