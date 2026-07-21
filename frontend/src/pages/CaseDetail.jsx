import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Upload, FileText, Trash2, Loader2, MessageSquare, Clock, Sparkles,
  ArrowLeft, BookOpen, ChevronRight, Search, Download,
} from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { casesApi, documentsApi, ragApi, transcriptsApi } from "@/lib/api";
import { PageHeader, Btn, EmptyState, Badge } from "@/components/ui-kit";
import { useAuthStore } from "@/lib/auth";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "documents", label: "Documents" },
  { key: "knowledge", label: "Case KB (RAG)" },
  { key: "transcripts", label: "Transcripts" },
  { key: "timeline", label: "Timeline" },
];

export default function CaseDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuthStore();
  const [tab, setTab] = useState("overview");
  const [c, setC] = useState(null);
  const [docs, setDocs] = useState([]);
  const [transcripts, setTranscripts] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [stats, setStats] = useState({ documents: 0, chunks: 0 });
  const [uploading, setUploading] = useState(false);

  // RAG
  const [ragQ, setRagQ] = useState("");
  const [ragBusy, setRagBusy] = useState(false);
  const [ragAns, setRagAns] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [cRes, dRes, tRes, tlRes, sRes] = await Promise.all([
        casesApi.get(id),
        documentsApi.list(id),
        transcriptsApi.list(id),
        casesApi.timeline(id),
        ragApi.stats(id),
      ]);
      setC(cRes.data); setDocs(dRes.data); setTranscripts(tRes.data);
      setTimeline(tlRes.data.events || []); setStats(sRes.data);
    } catch (e) {
      toast.error("Failed to load case");
    }
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      await documentsApi.upload(id, f);
      toast.success(`Uploaded ${f.name}`);
      await reload();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Upload failed");
    } finally { setUploading(false); e.target.value = ""; }
  };

  const removeDoc = async (docId) => {
    if (!confirm("Delete this document and its knowledge base entries?")) return;
    try {
      await documentsApi.remove(id, docId);
      toast.success("Document deleted");
      await reload();
    } catch { toast.error("Delete failed"); }
  };

  const runRag = async () => {
    if (!ragQ.trim()) return;
    setRagBusy(true); setRagAns(null);
    try {
      const { data } = await ragApi.query(id, ragQ);
      setRagAns(data);
      // credits changed — refresh user via /me later; simple UX: local balance update
      if (data.credits_remaining !== undefined) {
        useAuthStore.getState().setUser({ ...user, ai_credits_balance: data.credits_remaining });
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || "RAG query failed");
    } finally { setRagBusy(false); }
  };

  const removeCase = async () => {
    if (!confirm("Delete this case and all its documents/transcripts? This cannot be undone.")) return;
    try {
      await casesApi.remove(id);
      toast.success("Case deleted");
      nav("/cases");
    } catch { toast.error("Delete failed"); }
  };

  if (!c) {
    return <div className="text-sm text-[#71717A] dark:text-[#64748B]"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Loading case…</div>;
  }

  return (
    <div>
      <button onClick={() => nav("/cases")} className="text-xs text-[#71717A] dark:text-[#64748B] hover:text-[#0F172A] dark:text-[#E2E8F0] inline-flex items-center gap-1 mb-3"
        data-testid="back-to-cases">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to cases
      </button>

      <PageHeader
        eyebrow={c.case_number || "Untitled case number"}
        title={c.title}
        subtitle={[c.court, c.description].filter(Boolean).join(" · ")}
        actions={
          <>
            <Btn variant="outline" onClick={() => nav(`/dictation?case=${id}`)} data-testid="case-start-dictation">
              <Sparkles className="h-4 w-4" /> Dictate for this case
            </Btn>
            <Btn variant="danger" onClick={removeCase} data-testid="case-delete">
              <Trash2 className="h-4 w-4" /> Delete
            </Btn>
          </>
        }
        testId="case-header"
      />

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#E4E4E7] dark:border-[#1F2937] mb-6" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            data-testid={`case-tab-${t.key}`}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t.key
                ? "border-[#0F172A] text-[#0F172A] dark:text-[#E2E8F0]"
                : "border-transparent text-[#71717A] dark:text-[#64748B] hover:text-[#0F172A] dark:text-[#E2E8F0]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InfoCard label="Status" value={<Badge tone={c.status === "active" ? "success" : "neutral"}>{c.status}</Badge>} />
          <InfoCard label="Documents" value={stats.documents} />
          <InfoCard label="Knowledge chunks" value={stats.chunks} />
          <InfoCard label="Court" value={c.court || "—"} />
          <InfoCard label="Client ID" value={c.client_id || "—"} />
          <InfoCard label="Tags" value={c.tags?.join(", ") || "—"} />
        </div>
      )}

      {tab === "documents" && (
        <div>
          <div className="mb-4 flex items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
              data-testid="upload-doc-btn">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? "Uploading…" : "Upload PDF / DOCX / TXT"}
              <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={onFile} data-testid="upload-doc-input" />
            </label>
            <span className="text-xs text-[#71717A] dark:text-[#64748B]">Max 25MB. Text is auto-indexed into the case knowledge base.</span>
          </div>

          {docs.length === 0 ? (
            <EmptyState icon={FileText} title="No documents yet"
              description="Upload evidence, briefs, or judgments — they'll be indexed for RAG queries."
              testId="docs-empty" />
          ) : (
            <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
              {docs.map((d) => (
                <div key={d.id || d._id} data-testid={`doc-row-${d.id || d._id}`}
                  className="flex items-center justify-between px-5 py-3 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]">
                  <div className="min-w-0">
                    <div className="font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">{d.original_name}</div>
                    <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">
                      {(d.size_bytes / 1024).toFixed(1)} KB · {d.chunks_count} chunks ·{" "}
                      {new Date(d.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a href={documentsApi.downloadUrl(id, d.id || d._id) + `?_=${Date.now()}`} target="_blank" rel="noreferrer"
                      className="text-xs text-[#0F172A] dark:text-[#E2E8F0] hover:underline inline-flex items-center gap-1">
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                    <button onClick={() => removeDoc(d.id || d._id)} data-testid={`doc-delete-${d.id || d._id}`}
                      className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "knowledge" && (
        <div>
          <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="h-4 w-4 text-[#0F172A] dark:text-[#E2E8F0]" />
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Ask the case knowledge base</h3>
            </div>
            <p className="text-sm text-[#52525B] dark:text-[#94A3B8] mb-4">
              Queries are scoped strictly to this case's uploaded documents. Cross-case data leakage is prevented.
              <span className="text-[#71717A] dark:text-[#64748B]"> · 5 AI credits per query</span>
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2 border border-[#E4E4E7] dark:border-[#1F2937] rounded-md px-3 py-2.5 bg-white dark:bg-[#111827] focus-within:ring-2 focus-within:ring-[#0F172A] focus-within:ring-offset-2">
                <Search className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
                <input
                  data-testid="rag-input"
                  value={ragQ} onChange={(e) => setRagQ(e.target.value)}
                  placeholder="e.g. What did the FIR say about the alleged assault?"
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA] dark:placeholder:text-[#475569]"
                  onKeyDown={(e) => e.key === "Enter" && runRag()}
                />
              </div>
              <Btn onClick={runRag} disabled={ragBusy || !ragQ.trim()} data-testid="rag-submit">
                {ragBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
                Ask
              </Btn>
            </div>

            {ragAns && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="mt-6 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#111827] p-4"
                data-testid="rag-answer">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B] mb-2">
                  Answer {ragAns.grounded ? "· grounded" : "· no matching context"}
                </div>
                <div className="text-sm text-[#0F172A] dark:text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                  {ragAns.answer}
                </div>
                {ragAns.sources?.length > 0 && (
                  <div className="mt-4">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B] mb-2">Sources</div>
                    <div className="space-y-2">
                      {ragAns.sources.map((s, i) => (
                        <div key={i} className="text-xs text-[#52525B] dark:text-[#94A3B8] bg-white dark:bg-[#111827] rounded border border-[#E4E4E7] dark:border-[#1F2937] p-3">
                          <span className="text-[#0F172A] dark:text-[#E2E8F0] font-medium">[{i + 1}] </span>
                          {s.preview}
                          <span className="text-[#71717A] dark:text-[#64748B]"> — p.{s.page_number || "?"} · score {s.score}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <p className="mt-3 text-[10px] text-[#71717A] dark:text-[#64748B] italic">{ragAns.disclaimer}</p>
              </motion.div>
            )}
          </div>

          <div className="mt-4 text-xs text-[#71717A] dark:text-[#64748B]">
            KB size: <span className="text-[#0F172A] dark:text-[#E2E8F0] font-medium">{stats.chunks} chunks</span> from <span className="text-[#0F172A] dark:text-[#E2E8F0] font-medium">{stats.documents} documents</span>
          </div>
        </div>
      )}

      {tab === "transcripts" && (
        transcripts.length === 0 ? (
          <EmptyState icon={FileText} title="No saved transcripts"
            description="Start a dictation session — save it here to keep a durable copy per case."
            action={<Btn onClick={() => nav(`/dictation?case=${id}`)}>Start dictation</Btn>}
            testId="transcripts-empty" />
        ) : (
          <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
            {transcripts.map((t) => (
              <div key={t.id || t._id} className="px-5 py-4 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]"
                data-testid={`transcript-row-${t.id || t._id}`}>
                <div className="font-medium text-[#0F172A] dark:text-[#E2E8F0]">{t.title}</div>
                <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">
                  {t.language} · {Math.round((t.duration_seconds || 0) / 60)} min · {new Date(t.created_at).toLocaleString()}
                </div>
                {t.plain_text && (
                  <p className="mt-2 text-sm text-[#52525B] dark:text-[#94A3B8] line-clamp-3">{t.plain_text}</p>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === "timeline" && (
        timeline.length === 0 ? (
          <EmptyState icon={Clock} title="No timeline events" description="Events appear here as you upload documents and save transcripts." testId="timeline-empty" />
        ) : (
          <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
            {timeline.map((ev, i) => (
              <div key={i} className="flex items-start gap-3 px-5 py-4 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]"
                data-testid={`timeline-event-${i}`}>
                <div className="mt-1 h-2 w-2 rounded-full bg-[#0F172A] flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-[#0F172A] dark:text-[#E2E8F0]">{ev.title}</div>
                  <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">{new Date(ev.ts).toLocaleString()} · {ev.type}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#A1A1AA]" />
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-4">
      <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B]">{label}</div>
      <div className="mt-2 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]">{value}</div>
    </div>
  );
}
