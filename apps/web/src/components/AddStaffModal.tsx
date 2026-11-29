"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function AddStaffModal({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (msg: string) => void;
}) {
  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("TEACHER");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/academics/staff", {
        method: "POST",
        body: JSON.stringify({
          employeeCode,
          fullName,
          role,
          designation,
          department: department || undefined,
        }),
      });
      setEmployeeCode("");
      setFullName("");
      setDesignation("");
      setDepartment("");
      onAdded(`Staff ${fullName} added & login ID provisioned!`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add staff");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="glass-modal rounded-2xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Add Staff Member</h3>
          <button onClick={onClose} className="p-1 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
          <input
            type="text"
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value)}
            placeholder="Employee Code (e.g. EMP-105)"
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="TEACHER">Teacher</option>
            <option value="ADMIN">Admin / Office Staff</option>
            <option value="LIBRARIAN">Librarian</option>
            <option value="ACCOUNTS">Accounts / Fee Clerk</option>
            <option value="LAB_STAFF">Lab Assistant</option>
            <option value="SUPPORT_STAFF">Support Staff</option>
            <option value="VICE_PRINCIPAL">Vice Principal</option>
          </select>
          <input
            type="text"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="Designation (e.g. TGT Science)"
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Department (optional)"
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 text-red-700">{error}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium"
            >
              {loading ? "Saving..." : "Provision Staff"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
