"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { ROLES, MAHARASHTRA_DISTRICTS } from "@/lib/constants";
import { supabase, type MemberRow } from "@/lib/supabase";
import LoadingSpinner from "@/components/LoadingSpinner";

export default function AdminMembersPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoading && !user) router.push("/");
  }, [user, isLoading, router]);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("members")
      .select("*")
      .order("name");
    if (error) setError(error.message);
    setMembers((data as MemberRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    if (user?.role === ROLES.ADMIN) load();
  }, [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (branchFilter !== "all" && m.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.branch.toLowerCase().includes(q)
      );
    });
  }, [members, query, branchFilter]);

  if (isLoading || !user) return <LoadingSpinner />;
  if (user.role !== ROLES.ADMIN) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <p className="text-lg font-semibold text-gray-600">🚫 पहुँच अस्वीकृत</p>
      </div>
    );
  }

  const updateMember = async (id: string, patch: Partial<MemberRow>) => {
    setError("");
    const { error } = await supabase.from("members").update(patch).eq("id", id);
    if (error) {
      setError(error.message);
      return;
    }
    await load();
    setEditingId(null);
  };

  const deleteMember = async (id: string, name: string) => {
    if (!confirm(`क्या आप ${name} को हटाना चाहते हैं?`)) return;
    const { error } = await supabase.from("members").delete().eq("id", id);
    if (error) setError(error.message);
    else await load();
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/admin" className="text-sm text-saffron-dark">← वापस</Link>
        <h1 className="flex-1 text-xl font-bold text-center text-saffron-dark">👥 सदस्य प्रबंधन</h1>
      </div>

      <div className="space-y-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="नाम / फ़ोन / शाखा से खोजें"
          className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
        />
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="all">सभी शाखाएं ({members.length})</option>
          {MAHARASHTRA_DISTRICTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
      <p className="text-xs text-gray-500">{filtered.length} सदस्य दिख रहे हैं</p>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <ul className="divide-y divide-gray-100 bg-white rounded-2xl shadow-sm border border-gray-100">
          {filtered.map((m) => (
            <li key={m.id} className="p-3">
              {editingId === m.id ? (
                <MemberEditor
                  member={m}
                  onSave={(patch) => updateMember(m.id, patch)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{m.name}</p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {m.phone} · {m.branch} · {m.role}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      🔥 {m.current_streak} · कुल {m.total_attendance}
                    </p>
                  </div>
                  <button
                    onClick={() => setEditingId(m.id)}
                    className="text-xs px-2 py-1 rounded bg-saffron/10 text-saffron-dark"
                  >
                    ✎
                  </button>
                  <button
                    onClick={() => deleteMember(m.id, m.name)}
                    className="text-xs px-2 py-1 rounded bg-red-50 text-red-500"
                  >
                    🗑
                  </button>
                </div>
              )}
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="p-4 text-center text-sm text-gray-400">कोई सदस्य नहीं मिला</li>
          )}
        </ul>
      )}
    </div>
  );
}

function MemberEditor({
  member,
  onSave,
  onCancel,
}: {
  member: MemberRow;
  onSave: (patch: Partial<MemberRow>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [branch, setBranch] = useState(member.branch);
  const [role, setRole] = useState<MemberRow["role"]>(member.role);

  return (
    <div className="space-y-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full px-2 py-1 rounded border border-gray-200 text-sm"
        placeholder="नाम"
      />
      <select
        value={branch}
        onChange={(e) => setBranch(e.target.value)}
        className="w-full px-2 py-1 rounded border border-gray-200 text-sm"
      >
        {MAHARASHTRA_DISTRICTS.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <select
        value={role}
        onChange={(e) => setRole(e.target.value as MemberRow["role"])}
        className="w-full px-2 py-1 rounded border border-gray-200 text-sm"
      >
        <option value="member">member</option>
        <option value="leader">leader</option>
        <option value="admin">admin</option>
      </select>
      <div className="flex gap-2">
        <button
          onClick={() => onSave({ name, branch, role })}
          className="flex-1 py-1.5 rounded bg-saffron text-white text-xs font-semibold"
        >
          सहेजें
        </button>
        <button
          onClick={onCancel}
          className="flex-1 py-1.5 rounded bg-gray-100 text-gray-600 text-xs font-semibold"
        >
          रद्द करें
        </button>
      </div>
    </div>
  );
}
