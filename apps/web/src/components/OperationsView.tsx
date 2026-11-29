"use client";

import { useEffect, useState } from "react";
import {
  BookMarked,
  CalendarOff,
  CheckCircle2,
  FlaskConical,
  IndianRupee,
  Trash2,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type OpsSubTab = "leaves" | "library" | "fees" | "labs";

interface LeaveItem {
  id: string;
  applicantName: string;
  applicantRole: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
}

interface BookItem {
  id: string;
  title: string;
  author: string;
  totalCopies: number;
  availableCopies: number;
}

interface IssueItem {
  id: string;
  borrowerId: string;
  dueDate: string;
  book: { title: string };
}

interface FeeItem {
  id: string;
  receiptNo: string;
  admissionNo: string;
  studentName: string;
  quarter: string;
  totalAmount: number;
}

interface AssetItem {
  id: string;
  assetCode: string;
  name: string;
  labName: string;
  quantity: number;
  condition: string;
}

export function OperationsView({
  role,
  onStatus,
}: {
  role: string;
  onStatus: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<OpsSubTab>("leaves");

  // Leaves
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");

  // Library
  const [books, setBooks] = useState<BookItem[]>([]);
  const [activeIssues, setActiveIssues] = useState<IssueItem[]>([]);
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [bookCopies, setBookCopies] = useState(5);

  // Fees
  const [receipts, setReceipts] = useState<FeeItem[]>([]);
  const [admNo, setAdmNo] = useState("ADM-2018-0412");
  const [stuName, setStuName] = useState("Aarav Kumar");
  const [quarter, setQuarter] = useState("Q1 (Apr-Jun 2026)");
  const [vvnAmount, setVvnAmount] = useState(1500);

  // Labs
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [assetCode, setAssetCode] = useState("");
  const [assetName, setAssetName] = useState("");
  const [labName, setLabName] = useState("Computer Lab");

  const isExecutive =
    role === "CEO" || role === "PRINCIPAL" || role === "VICE_PRINCIPAL";
  const isAdmin = role === "ADMIN";
  const canApproveLeave = isExecutive;
  const canManageLib = role === "LIBRARIAN" || isAdmin || isExecutive;
  const canManageFees = role === "ACCOUNTS" || isAdmin || isExecutive;
  const canManageLabs = role === "LAB_STAFF" || isAdmin || isExecutive;

  useEffect(() => {
    void loadCurrentTab(subTab);
  }, [subTab]);

  async function loadCurrentTab(tab: OpsSubTab) {
    try {
      if (tab === "leaves") {
        const res = await apiFetch<{ leaves: LeaveItem[] }>("/operations/leaves");
        setLeaves(res.leaves);
      } else if (tab === "library") {
        const res = await apiFetch<{
          books: BookItem[];
          activeIssues: IssueItem[];
        }>("/operations/library");
        setBooks(res.books);
        setActiveIssues(res.activeIssues);
      } else if (tab === "fees") {
        const res = await apiFetch<{ receipts: FeeItem[] }>("/operations/fees");
        setReceipts(res.receipts);
      } else if (tab === "labs") {
        const res = await apiFetch<{ assets: AssetItem[] }>("/operations/labs");
        setAssets(res.assets);
      }
    } catch {
      // Scoped roles may not have access to every sub-tab
    }
  }

  async function applyLeave(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/operations/leaves", {
      method: "POST",
      body: JSON.stringify({ fromDate, toDate, reason }),
    });
    setReason("");
    onStatus("Leave request submitted.");
    await loadCurrentTab("leaves");
  }

  async function decideLeave(id: string, status: "APPROVED" | "REJECTED") {
    await apiFetch(`/operations/leaves/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    onStatus(`Leave ${status.toLowerCase()}.`);
    await loadCurrentTab("leaves");
  }

  async function cancelLeave(id: string) {
    await apiFetch(`/operations/leaves/${id}`, { method: "DELETE" });
    onStatus("Leave cancelled.");
    await loadCurrentTab("leaves");
  }

  async function addBook(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/operations/library/books", {
      method: "POST",
      body: JSON.stringify({
        title: bookTitle,
        author: bookAuthor,
        totalCopies: bookCopies,
      }),
    });
    setBookTitle("");
    setBookAuthor("");
    onStatus("Book added to library.");
    await loadCurrentTab("library");
  }

  async function removeBook(id: string) {
    await apiFetch(`/operations/library/books/${id}`, { method: "DELETE" });
    onStatus("Book removed from catalog.");
    await loadCurrentTab("library");
  }

  async function returnBook(txId: string) {
    await apiFetch(`/operations/library/return/${txId}`, { method: "POST" });
    onStatus("Book marked returned.");
    await loadCurrentTab("library");
  }

  async function createReceipt(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/operations/fees", {
      method: "POST",
      body: JSON.stringify({
        admissionNo: admNo,
        studentName: stuName,
        quarter,
        vvnAmount,
        tuitionFee: 0,
      }),
    });
    onStatus("VVN Fee receipt generated.");
    await loadCurrentTab("fees");
  }

  async function cancelReceipt(id: string) {
    await apiFetch(`/operations/fees/${id}`, { method: "DELETE" });
    onStatus("Fee receipt cancelled & removed.");
    await loadCurrentTab("fees");
  }

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/operations/labs", {
      method: "POST",
      body: JSON.stringify({ assetCode, name: assetName, labName }),
    });
    setAssetCode("");
    setAssetName("");
    onStatus("Lab asset recorded.");
    await loadCurrentTab("labs");
  }

  async function removeAsset(id: string) {
    await apiFetch(`/operations/labs/${id}`, { method: "DELETE" });
    onStatus("Lab asset removed.");
    await loadCurrentTab("labs");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "leaves" as const, label: "Leave Management", icon: <CalendarOff className="w-3.5 h-3.5" /> },
          { id: "library" as const, label: "Library", icon: <BookMarked className="w-3.5 h-3.5" /> },
          { id: "fees" as const, label: "Accounts & VVN Fees", icon: <IndianRupee className="w-3.5 h-3.5" /> },
          { id: "labs" as const, label: "Lab & IT Assets", icon: <FlaskConical className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border ${
              subTab === t.id
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "leaves" && (
        <div className="space-y-4">
          <form
            onSubmit={applyLeave}
            className="glass-card rounded-2xl p-5 grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Reason
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leave"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
            >
              Apply Leave
            </button>
          </form>

          <div className="glass-card rounded-2xl p-5 space-y-2.5">
            {leaves.map((l) => (
              <div
                key={l.id}
                className="p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {l.applicantName}
                  </span>{" "}
                  <span className="text-slate-400">({l.applicantRole})</span>
                  <div className="text-slate-600 mt-0.5">
                    {new Date(l.fromDate).toLocaleDateString()} →{" "}
                    {new Date(l.toDate).toLocaleDateString()} • {l.reason}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">
                    {l.status}
                  </span>
                  {canApproveLeave && l.status === "PENDING" && (
                    <>
                      <button
                        onClick={() => void decideLeave(l.id, "APPROVED")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                      <button
                        onClick={() => void decideLeave(l.id, "REJECTED")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </button>
                    </>
                  )}
                  {l.status !== "CANCELLED" && (
                    <button
                      onClick={() => void cancelLeave(l.id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "library" && (
        <div className="space-y-4">
          {canManageLib && (
            <form
              onSubmit={addBook}
              className="glass-card rounded-2xl p-5 grid sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="Book Title (e.g. NCERT Physics XII)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                placeholder="Author / Publisher"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="number"
                min={1}
                value={bookCopies}
                onChange={(e) => setBookCopies(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
              >
                Add Book
              </button>
            </form>
          )}

          <div className="glass-card rounded-2xl p-5 space-y-2">
            <h3 className="font-semibold text-sm text-slate-900">
              Library Catalog ({books.length})
            </h3>
            {books.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold">{b.title}</span> — {b.author} (
                  {b.availableCopies}/{b.totalCopies} available)
                </div>
                {canManageLib && (
                  <button
                    onClick={() => void removeBook(b.id)}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          {activeIssues.length > 0 && (
            <div className="glass-card rounded-2xl p-5 space-y-2">
              <h3 className="font-semibold text-sm text-slate-900">
                Active Book Issues
              </h3>
              {activeIssues.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <span>
                    {tx.book.title} → <strong>{tx.borrowerId}</strong>
                  </span>
                  {canManageLib && (
                    <button
                      onClick={() => void returnBook(tx.id)}
                      className="text-emerald-700 font-medium hover:underline"
                    >
                      Mark Returned
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === "fees" && (
        <div className="space-y-4">
          {canManageFees && (
            <form
              onSubmit={createReceipt}
              className="glass-card rounded-2xl p-5 grid sm:grid-cols-5 gap-3"
            >
              <input
                type="text"
                value={admNo}
                onChange={(e) => setAdmNo(e.target.value)}
                placeholder="Admission No"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                placeholder="Student Name"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                value={quarter}
                onChange={(e) => setQuarter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="number"
                min={0}
                value={vvnAmount}
                onChange={(e) => setVvnAmount(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
              >
                Generate VVN Receipt
              </button>
            </form>
          )}

          <div className="glass-card rounded-2xl p-5 space-y-2">
            {receipts.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-indigo-700">
                    {r.receiptNo}
                  </span>{" "}
                  • {r.studentName} ({r.admissionNo}) • {r.quarter} —{" "}
                  <strong>₹{r.totalAmount}</strong>
                </div>
                {canManageFees && (
                  <button
                    onClick={() => void cancelReceipt(r.id)}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    Cancel Receipt
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "labs" && (
        <div className="space-y-4">
          {canManageLabs && (
            <form
              onSubmit={addAsset}
              className="glass-card rounded-2xl p-5 grid sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="Asset Code (e.g. PHY-012)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Equipment Name"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <input
                type="text"
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                placeholder="Lab Name"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
              >
                Add Asset
              </button>
            </form>
          )}

          <div className="glass-card rounded-2xl p-5 space-y-2">
            {assets.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-semibold">{a.assetCode}</span>{" "}
                  • {a.name} ({a.labName}) — Qty: {a.quantity} • {a.condition}
                </div>
                {canManageLabs && (
                  <button
                    onClick={() => void removeAsset(a.id)}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
