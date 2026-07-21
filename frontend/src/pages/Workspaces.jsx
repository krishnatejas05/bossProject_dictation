import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, FolderKanban, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { casesApi } from "@/lib/api";
import { PageHeader, Btn, EmptyState } from "@/components/ui-kit";
import { motion } from "framer-motion";

export default function Workspaces() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const load = async () => {
    const { data } = await casesApi.list({ q: q || undefined });
    setItems(data);
  };
  useEffect(() => { load().catch(() => {}); }, []);
  useEffect(() => {
    const t = setTimeout(() => load().catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q]);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const { data } = await casesApi.create({ title: name.trim() });
      toast.success("Workspace created");
      setShowNew(false); setName("");
      nav(`/workspaces/${data.id || data._id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to create workspace");
    } finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Your workspaces"
        title="Workspaces"
        subtitle="One workspace per matter you're working on. Upload reference files inside — the AI reads them so its suggestions are grounded in your evidence."
        actions={
          <Btn onClick={() => setShowNew(true)} data-testid="new-workspace-btn">
            <Plus className="h-4 w-4" /> New workspace
          </Btn>
        }
        testId="workspaces-header"
      />

      <div className="mb-4 flex items-center gap-2 border border-[#E4E4E7] dark:border-[#1F2937] rounded-md bg-white dark:bg-[#111827] px-3 py-2 max-w-md">
        <Search className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
        <input
          data-testid="workspaces-search-input"
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search workspaces…"
          className="flex-1 bg-transparent outline-none text-sm text-[#0F172A] dark:text-[#E2E8F0] placeholder:text-[#A1A1AA]"
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={q ? "No workspaces match your search" : "Create your first workspace"}
          description={q ? "Try a different search term." : "A workspace holds your dictation + reference files. Every AI action inside it stays grounded in those files."}
          action={!q && <Btn onClick={() => setShowNew(true)} data-testid="empty-new-workspace-btn">New workspace</Btn>}
          testId="workspaces-empty"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((w) => (
            <motion.button
              key={w.id || w._id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.15 }}
              onClick={() => nav(`/workspaces/${w.id || w._id}`)}
              data-testid={`workspace-card-${w.id || w._id}`}
              className="text-left rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5 shadow-sm hover:shadow-md hover:border-[#0F172A]/20 dark:hover:border-[#E2E8F0]/30 transition-all"
            >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-md bg-[#F4F4F5] dark:bg-[#1F2937] text-[#0F172A] dark:text-[#E2E8F0] grid place-items-center flex-shrink-0">
                  <FolderKanban className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                    {w.title}
                  </h3>
                  <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1">
                    Updated {new Date(w.updated_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            data-testid="new-workspace-modal"
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937]">
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">New workspace</h3>
              <button onClick={() => setShowNew(false)} data-testid="close-new-workspace"
                className="p-1 rounded hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937]">
                <X className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
              </button>
            </div>
            <form onSubmit={submit} className="px-6 py-5 space-y-4">
              <label className="block">
                <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
                  Name
                </span>
                <input
                  autoFocus required data-testid="new-workspace-name"
                  value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sharma – bail petition"
                  className="mt-2 w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#0B0F14] text-[#0F172A] dark:text-[#E2E8F0] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A] dark:focus:ring-[#E2E8F0]"
                />
              </label>
              <p className="text-xs text-[#71717A] dark:text-[#64748B]">
                You can rename it anytime. That's all we need — no case number, court, or client fields.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Btn variant="outline" type="button" onClick={() => setShowNew(false)} data-testid="cancel-new-workspace">Cancel</Btn>
                <Btn type="submit" disabled={loading} data-testid="submit-new-workspace">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create
                </Btn>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
