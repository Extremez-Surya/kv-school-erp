"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function NewCircularModal({
  open,
  isPrincipal,
  onClose,
  onCreated,
}: {
  open: boolean;
  isPrincipal: boolean;
  onClose: () => void;
  onCreated: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<
    "ALL" | "TEACHERS" | "PARENTS" | "STUDENTS" | "STAFF"
  >("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/circulars", {
        method: "POST",
        body: JSON.stringify({
          title,
          body,
          audience,
          submitForApproval: true,
        }),
      });
      setTitle("");
      setBody("");
      onCreated(
        isPrincipal
          ? "Circular published to school portal & mobile app!"
          : "Circular submitted for Principal approval."
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create circular");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-modal rounded-2xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">
            Create Official Circular
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. PTM Schedule for Classes IX & X"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target Audience
            </label>
            <select
              value={audience}
              onChange={(e) =>
                setAudience(
                  e.target.value as
                    | "ALL"
                    | "TEACHERS"
                    | "PARENTS"
                    | "STUDENTS"
                    | "STAFF"
                )
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="ALL">All (Students, Parents &amp; Staff)</option>
              <option value="PARENTS">Parents Only</option>
              <option value="STUDENTS">Students Only</option>
              <option value="TEACHERS">Teachers Only</option>
              <option value="STAFF">All Staff</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Circular Message
            </label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the official notice details..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              required
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium"
            >
              {loading
                ? "Saving..."
                : isPrincipal
                  ? "Publish Immediately"
                  : "Submit for Approval"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
