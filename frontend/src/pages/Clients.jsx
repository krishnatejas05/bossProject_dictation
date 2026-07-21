import { useEffect, useState } from "react";
import { Plus, Users, Trash2, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { clientsApi } from "@/lib/api";
import { PageHeader, Btn, EmptyState } from "@/components/ui-kit";

export default function Clients() {
  const [items, setItems] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", notes: "" });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try { setItems((await clientsApi.list()).data); } catch {}
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await clientsApi.create(form);
      toast.success("Client added");
      setShowNew(false); setForm({ name: "", email: "", phone: "", company: "", notes: "" });
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to add client");
    } finally { setLoading(false); }
  };

  const remove = async (id) => {
    if (!confirm("Delete this client? Their cases will be detached but not deleted.")) return;
    try { await clientsApi.remove(id); toast.success("Client removed"); load(); }
    catch { toast.error("Delete failed"); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Client management"
        title="Clients"
        subtitle="Your firm's clients across all cases."
        actions={<Btn onClick={() => setShowNew(true)} data-testid="new-client-btn"><Plus className="h-4 w-4" /> New client</Btn>}
        testId="clients-header"
      />

      {items.length === 0 ? (
        <EmptyState icon={Users} title="No clients yet" description="Add a client to associate them with cases."
          action={<Btn onClick={() => setShowNew(true)} data-testid="empty-new-client-btn">Add client</Btn>} testId="clients-empty" />
      ) : (
        <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
          {items.map((c) => (
            <div key={c.id || c._id} data-testid={`client-row-${c.id || c._id}`}
              className="flex items-center justify-between px-5 py-4 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]">
              <div className="min-w-0">
                <div className="font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">{c.name}</div>
                <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5 truncate">
                  {[c.company, c.email, c.phone].filter(Boolean).join(" · ") || "No contact details"}
                </div>
              </div>
              <button onClick={() => remove(c.id || c._id)} className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded"
                data-testid={`client-delete-${c.id || c._id}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            data-testid="new-client-modal"
            className="w-full max-w-lg rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937]">
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">New client</h3>
              <button onClick={() => setShowNew(false)} className="p-1 rounded hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]">
                <X className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
              </button>
            </div>
            <form onSubmit={submit} className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ["name", "Name*", true], ["email", "Email"], ["phone", "Phone"],
                ["company", "Company"], ["notes", "Notes"],
              ].map(([k, l, req]) => (
                <label key={k} className={k === "notes" ? "col-span-2" : ""}>
                  <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">{l}</span>
                  {k === "notes" ? (
                    <textarea rows={2} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      data-testid={`new-client-${k}`}
                      className="mt-2 w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
                  ) : (
                    <input required={!!req} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      data-testid={`new-client-${k}`}
                      className="mt-2 w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
                  )}
                </label>
              ))}
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <Btn variant="outline" type="button" onClick={() => setShowNew(false)}>Cancel</Btn>
                <Btn type="submit" disabled={loading} data-testid="submit-new-client">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
                </Btn>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
