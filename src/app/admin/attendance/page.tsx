"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { ROLES } from "@/lib/constants";
import { supabase, todayIST } from "@/lib/supabase";
import LoadingSpinner from "@/components/LoadingSpinner";

interface AttendeeRow {
  attendance_id: number;
  member_id: string;
  name: string;
  branch: string;
}

export default function AdminAttendancePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [date, setDate] = useState(todayIST());
  const [rows, setRows] = useState<AttendeeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoading && !user) router.push("/");
  }, [user, isLoading, router]);

  const load = async () => {
    setLoading(true);
    setError("");
    const { data, error } = await supabase
      .from("attendance")
      .select("id, member_id, members(name, branch)")
      .eq("date", date)
      .order("id");
    if (error) {
      setError(error.message);
      setRows([]);
    } else {
      const out: AttendeeRow[] = ((data as unknown) as Array<{
        id: number;
        member_id: string;
        members: { name: string; branch: string } | { name: string; branch: string }[] | null;
      }>).map((r) => {
        const m = Array.isArray(r.members) ? r.members[0] : r.members;
        return {
          attendance_id: r.id,
          member_id: r.member_id,
          name: m?.name || "",
          branch: m?.branch || "",
        };
      });
      setRows(out);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user?.role === ROLES.ADMIN) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, user]);

  if (isLoading || !user) return <LoadingSpinner />;
  if (user.role !== ROLES.ADMIN) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <p className="text-lg font-semibold text-gray-600">🚫 पहुँच अस्वीकृत</p>
      </div>
    );
  }

  const unmark = async (attendance_id: number) => {
    if (!confirm("उपस्थिति हटाएं?")) return;
    const { error } = await supabase.from("attendance").delete().eq("id", attendance_id);
    if (error) setError(error.message);
    else await load();
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/admin" className="text-sm text-saffron-dark">← वापस</Link>
        <h1 className="flex-1 text-xl font-bold text-center text-saffron-dark">📅 उपस्थिति</h1>
      </div>

      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
      />

      {error && <p className="text-sm text-red-500">{error}</p>}

      {loading ? (
        <LoadingSpinner />
      ) : (
        <>
          <p className="text-sm text-gray-500">
            {rows.length} साधकों ने इस दिन उपस्थिति दर्ज की
          </p>
          <ul className="divide-y divide-gray-100 bg-white rounded-2xl border border-gray-100 shadow-sm">
            {rows.map((r) => (
              <li key={r.attendance_id} className="p-3 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{r.name}</p>
                  <p className="text-[11px] text-gray-500 truncate">{r.branch}</p>
                </div>
                <button
                  onClick={() => unmark(r.attendance_id)}
                  className="text-xs px-2 py-1 rounded bg-red-50 text-red-500"
                >
                  हटाएं
                </button>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="p-4 text-center text-sm text-gray-400">कोई उपस्थिति नहीं</li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
