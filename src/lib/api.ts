// api.ts — Supabase-backed API layer.
// All exported function signatures match the original GAS-backed version so
// existing components work unchanged.

import { supabase, todayIST, type MemberRow } from "./supabase";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toProfile(m: MemberRow): SignupData {
  return {
    id: m.id,
    name: m.name,
    phone: m.phone,
    role: m.role,
    totalAttendance: m.total_attendance ?? 0,
    currentStreak: m.current_streak ?? 0,
    lastAttendanceDate: m.last_attendance_date ?? "",
    joinDate: m.join_date ?? "",
    branch: m.branch ?? "",
  };
}

function errMsg(e: unknown, fallback: string): string {
  if (e && typeof e === "object" && "message" in e) {
    const msg = (e as { message?: unknown }).message;
    if (typeof msg === "string") return msg;
  }
  return fallback;
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface SignupData {
  id: string;
  name: string;
  phone: string;
  role: string;
  totalAttendance: number;
  currentStreak: number;
  lastAttendanceDate: string;
  joinDate: string;
  branch: string;
}

export async function signup(
  name: string,
  phone: string,
  role: string = "member",
  branch: string = ""
): Promise<ApiResponse<SignupData>> {
  const cleanName = (name || "").trim();
  const cleanPhone = (phone || "").trim();
  const cleanBranch = (branch || "").trim();
  const cleanRole = role === "leader" ? "leader" : "member";

  if (!cleanName || !cleanPhone) {
    return { success: false, error: "नाम और फ़ोन नंबर ज़रूरी हैं।" };
  }
  if (!cleanBranch) {
    return { success: false, error: "कृपया अपनी शाखा चुनें।" };
  }

  // Check duplicate phone
  const existing = await supabase
    .from("members")
    .select("id")
    .eq("phone", cleanPhone)
    .maybeSingle();
  if (existing.data) {
    return { success: false, error: "यह फ़ोन नंबर पहले से पंजीकृत है।" };
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      name: cleanName,
      phone: cleanPhone,
      branch: cleanBranch,
      role: cleanRole,
    })
    .select()
    .single();

  if (error || !data) {
    return { success: false, error: errMsg(error, "Signup failed") };
  }
  return { success: true, data: toProfile(data as MemberRow) };
}

export async function login(
  phone: string
): Promise<ApiResponse<SignupData>> {
  const cleanPhone = (phone || "").trim();
  if (!cleanPhone) {
    return { success: false, error: "फ़ोन नंबर ज़रूरी है।" };
  }
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("phone", cleanPhone)
    .maybeSingle();
  if (error) return { success: false, error: errMsg(error, "Login failed") };
  if (!data) return { success: false, error: "उपयोगकर्ता नहीं मिला। कृपया पहले साइन अप करें।" };
  return { success: true, data: toProfile(data as MemberRow) };
}

// ─── Attendance ──────────────────────────────────────────────────────────────

export interface AttendanceResult {
  marked: boolean;
  alreadyMarked?: boolean;
  totalAttendance: number;
  currentStreak: number;
  lastAttendanceDate: string;
}

export async function markAttendance(
  userId: string
): Promise<ApiResponse<AttendanceResult>> {
  if (!userId) return { success: false, error: "User ID missing." };

  const { data, error } = await supabase.rpc("mark_attendance", {
    p_member_id: userId,
  });

  if (error) return { success: false, error: errMsg(error, "Attendance failed") };
  // RPC returns a jsonb object matching ApiResponse<AttendanceResult-like>
  const result = data as {
    success: boolean;
    error?: string;
    data?: {
      alreadyMarked: boolean;
      currentStreak: number;
      totalAttendance: number;
      lastAttendanceDate: string;
    };
  };
  if (!result?.success) {
    return { success: false, error: result?.error || "Attendance failed" };
  }
  const d = result.data!;
  return {
    success: true,
    data: {
      marked: !d.alreadyMarked,
      alreadyMarked: d.alreadyMarked,
      currentStreak: d.currentStreak,
      totalAttendance: d.totalAttendance,
      lastAttendanceDate: d.lastAttendanceDate,
    },
  };
}

// ─── Leaderboard ─────────────────────────────────────────────────────────────

export type LeaderboardPeriod = "daily" | "weekly" | "monthly" | "all";

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  branch: string;
  attendance: number;
  leaderName: string;
}

export async function getLeaderboard(
  period: LeaderboardPeriod = "all",
  branch: string = "all"
): Promise<ApiResponse<LeaderboardEntry[]>> {
  const { data, error } = await supabase.rpc("get_leaderboard", {
    p_period: period,
    p_branch: branch,
  });
  if (error) return { success: false, error: errMsg(error, "Leaderboard failed") };

  // Leader name per branch (to preserve old shape)
  const { data: leaders } = await supabase
    .from("members")
    .select("branch, name, role")
    .in("role", ["leader", "admin"]);
  const leaderByBranch = new Map<string, string>();
  (leaders || []).forEach((l) => {
    if (!leaderByBranch.has(l.branch)) leaderByBranch.set(l.branch, l.name);
  });

  const rows = (data as Array<{
    rank: number;
    id: string;
    name: string;
    branch: string;
    attendance: number;
    streak: number;
  }>) || [];

  return {
    success: true,
    data: rows.map((r) => ({
      rank: r.rank,
      id: r.id,
      name: r.name,
      branch: r.branch,
      attendance: Number(r.attendance) || 0,
      leaderName: leaderByBranch.get(r.branch) || "",
    })),
  };
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  role: string;
  totalAttendance: number;
  currentStreak: number;
  lastAttendanceDate: string;
  joinDate: string;
  branch: string;
}

export async function getUserProfile(
  userId: string
): Promise<ApiResponse<UserProfile>> {
  if (!userId) return { success: false, error: "User ID required." };
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) return { success: false, error: errMsg(error, "Profile fetch failed") };
  if (!data) return { success: false, error: "User not found." };
  return { success: true, data: toProfile(data as MemberRow) };
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export interface AdminDashboard {
  todayCount: number;
  weeklyData: { date: string; count: number }[];
  inactiveUsers: { name: string; lastDate: string; daysInactive: number }[];
}

export async function getAdminDashboard(): Promise<ApiResponse<AdminDashboard>> {
  const { data, error } = await supabase.rpc("get_admin_dashboard");
  if (error) return { success: false, error: errMsg(error, "Admin dashboard failed") };
  const result = data as { success: boolean; data?: AdminDashboard; error?: string };
  if (!result?.success) return { success: false, error: result?.error || "Failed" };
  return { success: true, data: result.data };
}

// ─── Daily Content ───────────────────────────────────────────────────────────

export interface DailyBhaav {
  text: string;
  date: string;
}

export async function getDailyBhaav(): Promise<ApiResponse<DailyBhaav>> {
  const { data, error } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "DailyBhaav")
    .maybeSingle();
  if (error) return { success: false, error: errMsg(error, "Bhaav fetch failed") };
  return {
    success: true,
    data: { text: data?.value || "", date: todayIST() },
  };
}

// ─── Settings ────────────────────────────────────────────────────────────────

export interface AppSettings {
  [key: string]: string | boolean | number;
}

export async function getSettings(): Promise<ApiResponse<AppSettings>> {
  const { data, error } = await supabase.from("settings").select("key, value");
  if (error) return { success: false, error: errMsg(error, "Settings fetch failed") };
  const out: AppSettings = {};
  (data || []).forEach((r) => {
    out[r.key] = r.value;
  });
  return { success: true, data: out };
}

export async function updateSettings(
  userId: string,
  key: string,
  value: string
): Promise<ApiResponse<{ updated: boolean }>> {
  if (!userId || !key) {
    return { success: false, error: "userId and key are required." };
  }
  // Verify admin role
  const { data: me, error: meErr } = await supabase
    .from("members")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (meErr) return { success: false, error: errMsg(meErr, "Role check failed") };
  if (!me || me.role !== "admin") {
    return { success: false, error: "Only admins can update settings." };
  }

  const { error } = await supabase
    .from("settings")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) return { success: false, error: errMsg(error, "Settings update failed") };
  return { success: true, data: { updated: true } };
}

// ─── Today Count ─────────────────────────────────────────────────────────────

export interface TodayCount {
  count: number;
  date: string;
}

export async function getTodayCount(): Promise<ApiResponse<TodayCount>> {
  const today = todayIST();
  const { count, error } = await supabase
    .from("attendance")
    .select("*", { count: "exact", head: true })
    .eq("date", today);
  if (error) return { success: false, error: errMsg(error, "Today count failed") };
  return { success: true, data: { count: count || 0, date: today } };
}

// ─── Branch Attendance Report ─────────────────────────────────────────────────

export interface BranchAttendanceReport {
  period: string;
  branch: string;
  totalDays: number;
  dailyData: { date: string; count: number }[];
  userAttendance: {
    userId: string;
    name: string;
    attendedCount: number;
    totalDays: number;
    attendedDates: string[];
    currentStreak: number;
  }[];
  totalUniqueCount: number;
  totalAttendance: number;
  averagePercentage: number;
}

export async function getBranchAttendanceReport(
  branch: string,
  period: "weekly" | "monthly"
): Promise<ApiResponse<BranchAttendanceReport>> {
  const { data, error } = await supabase.rpc("get_branch_report", {
    p_branch: branch,
    p_period: period,
  });
  if (error) return { success: false, error: errMsg(error, "Report failed") };
  const result = data as {
    success: boolean;
    data?: {
      period: string;
      branch: string;
      totalDays: number;
      dailyData: { date: string; count: number }[];
      userAttendance: Array<{
        user_id: string;
        name: string;
        branch: string;
        current_streak: number;
        attended_count: number;
        total_days: number;
        attended_dates: string[];
      }>;
      totalUniqueCount: number;
      totalAttendance: number;
      averagePercentage: number;
    };
    error?: string;
  };
  if (!result?.success || !result.data) {
    return { success: false, error: result?.error || "Report failed" };
  }
  const d = result.data;
  return {
    success: true,
    data: {
      period: d.period,
      branch: d.branch,
      totalDays: d.totalDays,
      dailyData: d.dailyData,
      userAttendance: (d.userAttendance || []).map((u) => ({
        userId: u.user_id,
        name: u.name,
        attendedCount: u.attended_count,
        totalDays: u.total_days,
        attendedDates: u.attended_dates || [],
        currentStreak: u.current_streak || 0,
      })),
      totalUniqueCount: d.totalUniqueCount,
      totalAttendance: d.totalAttendance,
      averagePercentage: d.averagePercentage,
    },
  };
}

// ─── Today Attendees ──────────────────────────────────────────────────────────

export interface TodayAttendeesResult {
  attendees: { userId: string; name: string }[];
  count: number;
  date: string;
}

export async function getTodayAttendees(): Promise<ApiResponse<TodayAttendeesResult>> {
  const today = todayIST();
  const { data, error } = await supabase
    .from("attendance")
    .select("member_id, members(name)")
    .eq("date", today);
  if (error) return { success: false, error: errMsg(error, "Attendees fetch failed") };
  const rows = (data as Array<{ member_id: string; members: { name: string } | { name: string }[] | null }>) || [];
  const attendees = rows.map((r) => {
    const m = Array.isArray(r.members) ? r.members[0] : r.members;
    return { userId: r.member_id, name: m?.name || "" };
  });
  return {
    success: true,
    data: { attendees, count: attendees.length, date: today },
  };
}
