"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function AddStudentModal({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (msg: string) => void;
}) {
  const [admissionNo, setAdmissionNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("2011-05-15");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [className, setClassName] = useState("X");
  const [sectionName, setSectionName] = useState("A");
  const [rollNo, setRollNo] = useState(2);
  const [house, setHouse] = useState("Shivaji");
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/academics/students/bulk-import", {
        method: "POST",
        body: JSON.stringify({
          students: [
            {
              admissionNo,
              fullName,
              dob,
              gender,
              className,
              sectionName,
              rollNo,
              house,
              parentName,
              parentPhone,
              relation: "FATHER",
            },
          ],
        }),
      });
      setAdmissionNo("");
      setFullName("");
      setParentName("");
      setParentPhone("");
      onAdded(`Student ${fullName} admitted & logins provisioned!`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add student");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="glass-modal rounded-2xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">New Student Admission</h3>
          <button onClick={onClose} className="p-1 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={admissionNo}
              onChange={(e) => setAdmissionNo(e.target.value)}
              placeholder="Admission No (e.g. ADM-2026-301)"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Student Full Name"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <select
              value={gender}
              onChange={(e) =>
                setGender(e.target.value as "MALE" | "FEMALE" | "OTHER")
              }
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Class (e.g. X)"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <input
              type="text"
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
              placeholder="Section (e.g. A)"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <input
              type="number"
              min={1}
              value={rollNo}
              onChange={(e) => setRollNo(Number(e.target.value))}
              placeholder="Roll No"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <select
              value={house}
              onChange={(e) => setHouse(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value="Shivaji">Shivaji House</option>
              <option value="Tagore">Tagore House</option>
              <option value="Ashoka">Ashoka House</option>
              <option value="Raman">Raman House</option>
            </select>
            <input
              type="text"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Parent Full Name"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
            <input
              type="text"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="Parent Phone (10 digits)"
              className="px-3 py-2 rounded-lg border border-slate-300"
              required
            />
          </div>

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
              {loading ? "Saving..." : "Admit Student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
