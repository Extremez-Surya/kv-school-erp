"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, UserCheck, Building2, Sparkles } from "lucide-react";
import { apiFetch, saveSession, type StoredSession } from "@/lib/api";

const DEMO_ACCOUNTS = [
  { label: "CEO (Super Admin)", id: "KV-CEO-000", hint: "Full Access, Edit & Delete All" },
  { label: "Principal", id: "KV-PRIN-001", hint: "Analytics & Approvals" },
  { label: "Admin ERP", id: "KV-ADM-003", hint: "Admissions & Bulk Import" },
  { label: "Teacher", id: "KV-TCH-101", hint: "30s Class Attendance" },
  { label: "Student", id: "KV-S-2026-0001", hint: "Attendance, Homework & Results" },
  { label: "Parent", id: "KV-P-9811000001", hint: "Child Progress & Circulars" },
];

export default function LoginPage() {
  const router = useRouter();
  const [loginId, setLoginId] = useState("KV-PRIN-001");
  const [password, setPassword] = useState("KvDwarka@2026");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<StoredSession>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ loginId, password }),
      });
      saveSession(res);
      router.push("/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen bg-slate-950 flex items-center justify-center p-6 overflow-hidden">
      {/* Ambient Glassmorphism Orbs */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-sky-500/25 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[32rem] rounded-full bg-violet-600/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-4xl grid md:grid-cols-2 rounded-3xl overflow-hidden border border-white/20 bg-white/10 backdrop-blur-2xl shadow-[0_25px_70px_rgba(0,0,0,0.45)]">
        <div className="p-8 text-white flex flex-col justify-between bg-gradient-to-br from-slate-900/75 via-indigo-950/60 to-slate-900/80 border-r border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-indigo-200 text-xs font-medium mb-6">
              <Building2 className="w-3.5 h-3.5" />
              Kendriya Vidyalaya Sector 5 Dwarka
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3 bg-gradient-to-r from-white via-indigo-100 to-sky-200 bg-clip-text text-transparent">
              Unified School ERP
            </h1>
            <p className="text-slate-300/90 text-sm leading-relaxed">
              Next-generation academic, attendance, and governance ecosystem
              crafted for 3,000+ students &amp; 120+ staff with strict RBAC and
              immutable audit trails.
            </p>
          </div>

          <div className="space-y-3 pt-8">
            <p className="text-[11px] uppercase tracking-wider text-indigo-200/80 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Quick Demo Role Switcher
            </p>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const active = loginId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setLoginId(acc.id);
                      setPassword("KvDwarka@2026");
                    }}
                    className={`text-left px-3.5 py-2.5 rounded-xl backdrop-blur-md border transition flex items-center justify-between ${
                      active
                        ? "bg-indigo-500/30 border-indigo-300/60 shadow-lg shadow-indigo-500/10"
                        : "bg-white/5 hover:bg-white/15 border-white/10"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {acc.label}
                      </div>
                      <div className="text-xs text-slate-300/80">{acc.hint}</div>
                    </div>
                    <span className="text-xs font-mono text-indigo-200 bg-white/10 px-2 py-0.5 rounded-md">
                      {acc.id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-8 md:p-10 flex flex-col justify-center bg-white/85 backdrop-blur-2xl">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter your provisioned School ID &amp; password
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                School Login ID
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white/80 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm shadow-xs"
                  placeholder="e.g. KV-PRIN-001"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white/80 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm shadow-xs"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50/90 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-semibold text-sm shadow-lg shadow-indigo-500/25 transition flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              {loading ? "Authenticating..." : "Sign in to Portal"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
