"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { ROLES } from "@/lib/constants";
import { supabase } from "@/lib/supabase";
import LoadingSpinner from "@/components/LoadingSpinner";

/**
 * CSV format expected (first row = header, comma-separated):
 *   name,phone,branch,role
 *
 * Example:
 *   राम कुमार,9876543210,पुणे-नगर रोड,member
 *   सीता देवी,9876543211,नाशिक सिटी,leader
 */

interface ParsedRow {
  name: string;
  phone: string;
  branch: string;
  role: "member" | "leader" | "admin";
  _line: number;
  _error?: string;
}

function parseCSV(text: string): ParsedRow[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(",").map((s) => s.trim().toLowerCase());
  const idx = {
    name: header.indexOf("name"),
    phone: header.indexOf("phone"),
    branch: header.indexOf("branch"),
    role: header.indexOf("role"),
  };
  const out: ParsedRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((s) => s.trim());
    const name = idx.name >= 0 ? cols[idx.name] : "";
    const phone = idx.phone >= 0 ? cols[idx.phone] : "";
    const branch = idx.branch >= 0 ? cols[idx.branch] : "";
    const rawRole = (idx.role >= 0 ? cols[idx.role] : "member").toLowerCase();
    const role: ParsedRow["role"] =
      rawRole === "leader" || rawRole === "admin" ? (rawRole as ParsedRow["role"]) : "member";
    const row: ParsedRow = { name, phone, branch, role, _line: i + 1 };
    if (!name || !phone || !branch) row._error = "नाम / फ़ोन / शाखा ज़रूरी है";
    out.push(row);
  }
  return out;
}

export default function AdminImportPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [result, setResult] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) router.push("/");
  }, [user, isLoading, router]);

  if (isLoading || !user) return <LoadingSpinner />;
  if (user.role !== ROLES.ADMIN) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <p className="text-lg font-semibold text-gray-600">🚫 पहुँच अस्वीकृत</p>
      </div>
    );
  }

  const preview = () => setRows(parseCSV(csv));

  const runImport = async () => {
    const valid = rows.filter((r) => !r._error);
    if (valid.length === 0) return;
    setBusy(true);
    setResult("");
    const batch = valid.map((r) => ({
      name: r.name,
      phone: r.phone,
      branch: r.branch,
      role: r.role,
    }));
    const { error, count } = await supabase
      .from("members")
      .upsert(batch, { onConflict: "phone", count: "exact" });
    setBusy(false);
    if (error) setResult("❌ " + error.message);
    else setResult(`✅ ${count ?? valid.length} सदस्य सफलतापूर्वक जोड़े/अपडेट किए गए।`);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/admin" className="text-sm text-saffron-dark">← वापस</Link>
        <h1 className="flex-1 text-xl font-bold text-center text-saffron-dark">📥 CSV आयात</h1>
      </div>

      <div className="text-xs text-gray-500 bg-gray-50 rounded-xl p-3 border border-gray-200">
        <p className="font-semibold mb-1">CSV प्रारूप:</p>
        <code className="block text-[10px] whitespace-pre">
{`name,phone,branch,role
राम कुमार,9876543210,पुणे-नगर रोड,member
सीता देवी,9876543211,नाशिक सिटी,leader`}
        </code>
      </div>

      <textarea
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        placeholder="यहाँ CSV पेस्ट करें…"
        rows={8}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono"
      />

      <div className="flex gap-2">
        <button
          onClick={preview}
          className="flex-1 py-2 rounded-xl bg-saffron/10 border border-saffron/30 text-saffron-dark text-sm font-semibold"
        >
          पूर्वावलोकन
        </button>
        <button
          onClick={runImport}
          disabled={busy || rows.filter((r) => !r._error).length === 0}
          className="flex-1 py-2 rounded-xl bg-saffron text-white text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "आयात हो रहा है…" : "आयात करें"}
        </button>
      </div>

      {result && <p className="text-sm">{result}</p>}

      {rows.length > 0 && (
        <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 bg-white">
          <div className="p-2 text-xs font-semibold text-gray-600">
            {rows.length} पंक्तियाँ · {rows.filter((r) => r._error).length} त्रुटियाँ
          </div>
          {rows.slice(0, 50).map((r) => (
            <div key={r._line} className="p-2 text-xs">
              <span className={r._error ? "text-red-500" : "text-gray-700"}>
                #{r._line} {r.name} · {r.phone} · {r.branch} · {r.role}
                {r._error && ` — ${r._error}`}
              </span>
            </div>
          ))}
          {rows.length > 50 && (
            <div className="p-2 text-[11px] text-gray-400">…और {rows.length - 50} पंक्तियाँ</div>
          )}
        </div>
      )}
    </div>
  );
}
