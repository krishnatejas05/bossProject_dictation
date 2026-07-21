// Sidebar panel of legal AI skills, callable from the dictation editor.
import { useEffect, useState } from "react";
import { Sparkles, Loader2, X, Copy, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { aiApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";
import { motion, AnimatePresence } from "framer-motion";

export default function AISkillsPanel({ editor, caseId }) {
  const [skills, setSkills] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [useRag, setUseRag] = useState(false);
  const setUser = useAuthStore((s) => s.setUser);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    aiApi.skills().then((r) => setSkills(r.data)).catch(() => {});
  }, []);

  const getInputText = () => {
    if (!editor) return "";
    const { from, to } = editor.state.selection;
    if (from !== to) return editor.state.doc.textBetween(from, to, " ");
    return editor.getText();
  };

  const run = async (skill) => {
    const text = getInputText();
    if (!text.trim()) return toast.message("Select some text or write something first.");
    setSelected(skill); setResult(null); setBusy(true);
    try {
      const { data } = await aiApi.run({
        skill_key: skill.skill_key,
        input_text: text,
        case_id: caseId || null,
        use_rag: useRag && !!caseId,
      });
      setResult(data);
      setUser({ ...user, ai_credits_balance: data.credits_remaining });
    } catch (e) {
      const detail = e?.response?.data?.detail || "AI skill failed";
      toast.error(detail);
      setSelected(null);
    } finally { setBusy(false); }
  };

  const replaceSelection = () => {
    if (!editor || !result) return;
    const { from, to } = editor.state.selection;
    if (from !== to) editor.chain().focus().insertContentAt({ from, to }, result.output).run();
    else editor.chain().focus().insertContent(result.output).run();
    toast.success("Inserted into editor");
    setResult(null); setSelected(null);
  };

  const insertBelow = () => {
    if (!editor || !result) return;
    editor.chain().focus("end").insertContent(`\n\n${result.output}\n`).run();
    toast.success("Appended to end");
    setResult(null); setSelected(null);
  };

  const copyOut = async () => {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.output); toast.success("Copied"); } catch {}
  };

  return (
    <aside className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
      <div className="px-5 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#0F172A] dark:text-[#E2E8F0]" />
          <h3 className="font-serif-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">Legal AI skills</h3>
        </div>
        <span className="text-[10px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B]">
          {(user?.ai_credits_balance ?? 0).toLocaleString("en-IN")} credits
        </span>
      </div>

      {caseId && (
        <div className="px-5 py-3 border-b border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#111827]">
          <label className="inline-flex items-center gap-2 text-xs text-[#3F3F46] dark:text-[#CBD5E1]" data-testid="use-rag-toggle">
            <input type="checkbox" checked={useRag} onChange={(e) => setUseRag(e.target.checked)} className="accent-[#0F172A]" />
            Ground answer in this case's knowledge base (RAG)
          </label>
        </div>
      )}

      <div className="p-3 grid grid-cols-1 gap-1.5">
        {skills.map((s) => (
          <button
            key={s.skill_key}
            data-testid={`skill-btn-${s.skill_key}`}
            onClick={() => run(s)}
            disabled={busy}
            className="w-full flex items-center justify-between text-left rounded-md px-3 py-2 hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors disabled:opacity-50"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]">{s.skill_name}</div>
              <div className="text-[11px] text-[#71717A] dark:text-[#64748B] truncate">{s.description}</div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[10px] uppercase tracking-wider bg-[#F4F4F5] dark:bg-[#1F2937] text-[#3F3F46] dark:text-[#CBD5E1] px-1.5 py-0.5 rounded">
                {s.credit_cost}c
              </span>
              {s.is_premium && <span className="text-[10px] uppercase tracking-wider text-[#0F172A] dark:text-[#E2E8F0]">★</span>}
            </div>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-50 grid place-items-center p-4"
            data-testid="ai-result-modal">
            <motion.div
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              className="w-full max-w-2xl rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg max-h-[80vh] flex flex-col">
              <div className="px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937] flex items-center justify-between">
                <div>
                  <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">{selected.skill_name}</h3>
                  <p className="text-xs text-[#71717A] dark:text-[#64748B]">{selected.description}</p>
                </div>
                <button onClick={() => { setSelected(null); setResult(null); }} className="p-1 hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] rounded">
                  <X className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {busy && (
                  <div className="flex items-center gap-2 text-sm text-[#52525B] dark:text-[#94A3B8]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Running skill…
                  </div>
                )}
                {result && (
                  <div>
                    {result.grounded && (
                      <div className="mb-3 inline-flex items-center gap-1.5 text-[11px] bg-[#DCFCE7] text-[#166534] px-2 py-1 rounded">
                        Grounded in {result.sources?.length || 0} sources
                      </div>
                    )}
                    <div data-testid="ai-result-output"
                      className="whitespace-pre-wrap text-sm text-[#0F172A] dark:text-[#E2E8F0] leading-relaxed">
                      {result.output}
                    </div>
                    {result.sources?.length > 0 && (
                      <div className="mt-5">
                        <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B] mb-2">Sources</div>
                        <div className="space-y-2">
                          {result.sources.map((s, i) => (
                            <div key={i} className="text-xs text-[#52525B] dark:text-[#94A3B8] bg-[#FAFAFA] dark:bg-[#111827] rounded border border-[#E4E4E7] dark:border-[#1F2937] p-3">
                              <span className="font-medium text-[#0F172A] dark:text-[#E2E8F0]">[{i + 1}]</span> {s.preview}
                              <span className="text-[#71717A] dark:text-[#64748B]"> — p.{s.page_number || "?"} · score {s.score}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <p className="mt-4 text-[10px] italic text-[#71717A] dark:text-[#64748B]">{result.disclaimer}</p>
                  </div>
                )}
              </div>
              {result && (
                <div className="px-6 py-4 border-t border-[#E4E4E7] dark:border-[#1F2937] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#71717A] dark:text-[#64748B]">
                    -{result.credits_used} credits · {result.credits_remaining.toLocaleString("en-IN")} remaining
                  </span>
                  <div className="flex gap-2">
                    <button onClick={copyOut} data-testid="ai-copy-btn"
                      className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
                      <Copy className="h-4 w-4" /> Copy
                    </button>
                    <button onClick={insertBelow} data-testid="ai-insert-btn"
                      className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
                      <ArrowRight className="h-4 w-4" /> Insert below
                    </button>
                    <button onClick={replaceSelection} data-testid="ai-replace-btn"
                      className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-3 py-2 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors">
                      Replace selection
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
