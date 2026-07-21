import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, FolderKanban, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { casesApi, clientsApi } from "@/lib/api";
import { PageHeader, Btn, EmptyState, Badge } from "@/components/ui-kit";
import { motion } from "framer-motion";

export default function Cases() {
  const [cases, setCases] = useState([]);
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ title: "", case_number: "", court: "", client_id: "", description: "", status: "active", tags: "" });
  const nav = useNavigate();

  const load = async () => {
    const [c, cl] = await Promise.all([casesApi.list({ q: q || undefined }), clientsApi.list()]);
    setCases(c.data); setClients(cl.data);
  };
  useEffect(() => { load().catch(() => {}); }, []); // initial
  useEffect(() => { const t = setTimeout(() => load().catch(() => {}), 300); return () => clearTimeout(t); }, [q]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, client_id: form.client_id || null, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean) };
      const { data } = await casesApi.create(payload);
      toast.success("Case created");
      setShowNew(false);
      setForm({ title: "", case_number: "", court: "", client_id: "", description: "", status: "active", tags: "" });
      nav(`/cases/${data.id || data._id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to create case");
    } finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Case management"
        title="All cases"
        subtitle="Organise every matter — dictations, documents, and AI knowledge — by case."
        actions={
          <Btn onClick={() => setShowNew(true)} data-testid="new-case-btn">
            <Plus className="h-4 w-4" /> New case
          </Btn>
        }
        testId="cases-header"
      />

      <div className="mb-4 flex items-center gap-2 border border-[#E4E4E7] dark:border-[#1F2937] rounded-md bg-white dark:bg-[#111827] px-3 py-2 max-w-md">
        <Search className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
        <input
          data-testid="cases-search-input"
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search title, case number, description…"
          className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA] dark:placeholder:text-[#475569]"
        />
      </div>

      {cases.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={q ? "No cases match your search" : "Start organising by case"}
          description={q ? "Try a different search term." : "Every dictation, document and AI draft lives under a case. Create your first."}
          action={!q && <Btn onClick={() => setShowNew(true)} data-testid="empty-new-case-btn">Create case</Btn>}
          testId="cases-empty"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cases.map((c) => (
            <motion.button
              key={c.id || c._id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.15 }}
              onClick={() => nav(`/cases/${c.id || c._id}`)}
              data-testid={`case-card-${c.id || c._id}`}
              className="text-left rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5 shadow-sm hover:shadow-md hover:border-[#0F172A]/20 transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-serif-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                    {c.title}
                  </h3>
                  <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1 truncate">
                    {c.case_number || "No case number"} · {c.court || "—"}
                  </div>
                </div>
                <Badge tone={c.status === "active" ? "success" : c.status === "closed" ? "neutral" : "warn"}>
                  {c.status}
                </Badge>
              </div>
              {c.description && (
                <p className="mt-3 text-sm text-[#52525B] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                  {c.description}
                </p>
              )}
              {c.tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {c.tags.slice(0, 4).map((t) => (
                    <span key={t} className="text-[10px] uppercase tracking-wider text-[#3F3F46] dark:text-[#CBD5E1] bg-[#F4F4F5] dark:bg-[#1F2937] px-2 py-0.5 rounded">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-4 text-[11px] text-[#71717A] dark:text-[#64748B]">
                Updated {new Date(c.updated_at).toLocaleDateString()}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* New case modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            data-testid="new-case-modal"
            className="w-full max-w-lg rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937]">
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">New case</h3>
              <button onClick={() => setShowNew(false)} className="p-1 rounded hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]" data-testid="close-new-case">
                <X className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
              </button>
            </div>
            <form onSubmit={submit} className="px-6 py-5 space-y-4">
              <Field label="Title" required>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  data-testid="new-case-title"
                  className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Case number">
                  <input value={form.case_number} onChange={(e) => setForm({ ...form, case_number: e.target.value })}
                    data-testid="new-case-number"
                    className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
                </Field>
                <Field label="Court">
                  <input value={form.court} onChange={(e) => setForm({ ...form, court: e.target.value })}
                    data-testid="new-case-court"
                    className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
                </Field>
              </div>
              <Field label="Client">
                <select value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                  data-testid="new-case-client"
                  className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A] bg-white dark:bg-[#111827]">
                  <option value="">— No client —</option>
                  {clients.map((c) => (<option key={c.id || c._id} value={c.id || c._id}>{c.name}</option>))}
                </select>
              </Field>
              <Field label="Tags (comma-separated)">
                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="bail, criminal, s.437"
                  data-testid="new-case-tags"
                  className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
              </Field>
              <Field label="Description">
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  data-testid="new-case-desc"
                  className="w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
              </Field>
              <div className="flex justify-end gap-2 pt-2">
                <Btn variant="outline" type="button" onClick={() => setShowNew(false)} data-testid="cancel-new-case">Cancel</Btn>
                <Btn type="submit" disabled={loading} data-testid="submit-new-case">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Create case
                </Btn>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children, required }) {
  return (
    <div>
      <label className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
        {label}{required && <span className="text-[#DC2626]"> *</span>}
      </label>
      <div className="mt-2">{children}</div>
    </div>
  );
}
