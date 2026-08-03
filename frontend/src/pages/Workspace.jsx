// Unified workspace view: dictation editor + reference-file panel + AI skills.
// Replaces the old CaseDetail (tabs + client/case-number/court/tags) with a single
// lawyer-friendly page. AI grounding scope = this workspace's files only.
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft, Loader2, Trash2, Copy, FileDown, Sparkles, Save, Upload, FileText,
  Download, AlertTriangle, Check, Pencil,
} from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import RecorderControls from "@/components/RecorderControls";
import AISkillsPanel from "@/components/AISkillsPanel";
import { PageHeader, Btn, EmptyState } from "@/components/ui-kit";
import { storage } from "@/utils/storage";
import { requestMicPermission, listMicrophones } from "@/utils/microphone";
import { createSpeechController, isSpeechSupported } from "@/utils/speechRecognition";
import { buildParagraphHtml, cleanupHtmlPreservingTags, ruleBasedCleanup } from "@/utils/grammarCheck";
import { exportToPdf } from "@/utils/exportPdf";
import { exportToDocx } from "@/utils/exportDocx";
import { aiApi, casesApi, documentsApi, grammarApi, transcriptsApi } from "@/lib/api";

const LANGUAGES = [
  { value: "en-IN", label: "English (India)" },
  { value: "kn-IN", label: "ಕನ್ನಡ · Kannada (India)" },
];

// Per-workspace autosave key so multiple workspaces don't overwrite each other in localStorage
const draftKey = (id) => `lda_draft_${id}`;

export default function Workspace() {
  const { id } = useParams();
  const nav = useNavigate();
  const [ws, setWs] = useState(null);
  const [docs, setDocs] = useState([]);
  const [uploading, setUploading] = useState(false);

  // Rename inline
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [savingName, setSavingName] = useState(false);

  // Editor / speech state
  const initial = storage.getSettings();
  const [mics, setMics] = useState([]);
  const [selectedMic, setSelectedMic] = useState(initial.micId || "default");
  const [language, setLanguage] = useState(initial.language || "en-IN");
  const [status, setStatus] = useState("idle");
  const [interim, setInterim] = useState("");
  const [autosaveMsg, setAutosaveMsg] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [supported] = useState(isSpeechSupported());
  const [micPermission, setMicPermission] = useState(null);
  const [duration, setDuration] = useState(0);
  const [audioUploading, setAudioUploading] = useState(false);

  const editorRef = useRef(null);
  const speechRef = useRef(null);
  const startedAt = useRef(null);

  const languageLabel = useMemo(
    () => LANGUAGES.find((l) => l.value === language)?.label || language,
    [language]
  );

  // Load workspace + its reference documents
  const reload = useCallback(async () => {
    try {
      const [w, d] = await Promise.all([casesApi.get(id), documentsApi.list(id)]);
      setWs(w.data);
      setDocs(d.data);
    } catch { toast.error("Failed to load workspace"); }
  }, [id]);
  useEffect(() => { reload(); }, [reload]);

  // Mic setup
  useEffect(() => {
    (async () => {
      const granted = await requestMicPermission();
      setMicPermission(granted);
      const devices = await listMicrophones();
      setMics(devices);
      if (devices.length && !devices.find((d) => d.deviceId === selectedMic)) {
        setSelectedMic(devices[0].deviceId || "default");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { storage.saveSettings({ micId: selectedMic, language }); }, [selectedMic, language]);

  // Speech controller
  useEffect(() => {
    if (!supported) return;
    speechRef.current = createSpeechController({
      onFinal: (text) => {
        if (!text) return;
        const ed = editorRef.current;
        if (!ed) return;
        const trimmed = text.replace(/\s+/g, " ").trim();
        if (!trimmed) return;
        ed.commands.focus("end");
        ed.commands.insertContent(trimmed + " ");
      },
      onInterim: (text) => setInterim(text),
      onStatus: (s) => {
        setStatus(s);
        if (s === "recording") startedAt.current = Date.now();
        if ((s === "paused" || s === "stopped") && startedAt.current) {
          setDuration((d) => d + Math.floor((Date.now() - startedAt.current) / 1000));
          startedAt.current = null;
        }
      },
      onError: (msg) => toast.error(`Recognition: ${msg}`),
    });
    return () => { speechRef.current && speechRef.current.destroy(); };
  }, [supported]);
  useEffect(() => { if (speechRef.current) speechRef.current.setLanguage(language); }, [language]);

  // Handlers
  const handleRecord = async () => {
    if (!supported) return toast.error("Speech recognition not supported in this browser.");
    if (micPermission === false) {
      const g = await requestMicPermission(); setMicPermission(g);
      if (!g) return toast.error("Microphone permission is required to record.");
    }
    speechRef.current.start();
  };
  const handlePause = () => speechRef.current?.pause();
  const handleResume = () => speechRef.current?.resume();
  const handleStop = () => speechRef.current?.stop();

  const handleAutosave = (html) => {
    try { localStorage.setItem(draftKey(id), html); } catch {}
    const now = new Date();
    setAutosaveMsg(`Draft saved · ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`);
  };

  const getInitialHtml = () => {
    try { return localStorage.getItem(draftKey(id)) || ""; } catch { return ""; }
  };

  const handleCopy = async () => {
    const ed = editorRef.current; if (!ed) return;
    try { await navigator.clipboard.writeText(ed.getText()); toast.success("Copied to clipboard"); }
    catch { toast.error("Clipboard blocked"); }
  };
  const handleExportPdf = async () => {
    const ed = editorRef.current; if (!ed) return;
    try { await exportToPdf({ html: ed.getHTML(), language: languageLabel }); toast.success("PDF downloaded"); }
    catch { toast.error("PDF export failed"); }
  };
  const handleExportDocx = async () => {
    const ed = editorRef.current; if (!ed) return;
    try { await exportToDocx({ html: ed.getHTML(), language: languageLabel }); toast.success("DOCX downloaded"); }
    catch { toast.error("DOCX export failed"); }
  };
  const handleGrammarCheck = async () => {
    const ed = editorRef.current; if (!ed) return;
    const html = ed.getHTML(); const plain = ed.getText().trim();
    if (!plain) return toast.message("Nothing to clean up yet.");

    const fallbackCleanup = () => {
      ed.commands.setContent(cleanupHtmlPreservingTags(html), false);
    };

    if (language !== "en-IN") {
      fallbackCleanup();
      return toast.success("Applied basic cleanup. AI polish is English-only.");
    }

    setAiLoading(true);
    try {
      const { data } = await aiApi.run({
        skill_key: "grammar_fix",
        input_text: ed.getText(),
        case_id: id || null,
        use_rag: false,
      });
      const cleanedText = data?.output?.trim();
      if (cleanedText && cleanedText !== ed.getText().trim()) {
        ed.commands.setContent(buildParagraphHtml(cleanedText), false);
        toast.success("Grammar cleaned with Legal AI skills");
      } else {
        fallbackCleanup();
        toast.success("Applied basic cleanup");
      }
    } catch (e) {
      const rootCause = e?.response?.data?.detail || e?.message || "AI skill unavailable";
      try {
        const { data } = await grammarApi.cleanup(ed.getText(), language);
        const cleanedText = data?.cleaned?.trim();
        if (cleanedText && cleanedText !== ed.getText().trim()) {
          ed.commands.setContent(buildParagraphHtml(cleanedText), false);
          toast.success("Grammar cleaned with Legal AI skills");
        } else {
          fallbackCleanup();
          const reason = rootCause.includes("EMERGENT_LLM_KEY")
            ? "backend LLM key not configured"
            : rootCause;
          toast.success(`Applied basic cleanup (${reason})`);
        }
      } catch (fallbackErr) {
        fallbackCleanup();
        const fallbackReason = fallbackErr?.response?.data?.detail || fallbackErr?.message || rootCause;
        const reason = fallbackReason.includes("EMERGENT_LLM_KEY")
          ? "backend LLM key not configured"
          : fallbackReason;
        toast.success(`Applied basic cleanup (${reason})`);
      }
    } finally { setAiLoading(false); }
  };

  const handleAudioUpload = async (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Audio exceeds 25MB limit");
      return;
    }
    setAudioUploading(true);
    try {
      const { data } = await transcriptsApi.uploadAudio(id, file, language);
      const text = data?.text?.trim();
      if (!text) {
        toast.error("No transcription text was returned");
        return;
      }
      const ed = editorRef.current;
      if (!ed) return;
      const cleanedText = ruleBasedCleanup(text);
      if (!cleanedText) {
        toast.error("Transcription returned empty text after cleanup");
        return;
      }
      ed.commands.focus("end");
      ed.commands.insertContent({ type: "text", text: `${cleanedText} ` });
      toast.success("Audio transcribed and cleaned into the draft");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Audio transcription failed");
    } finally {
      setAudioUploading(false);
    }
  };
  const handleClear = () => {
    const ed = editorRef.current; if (!ed) return;
    ed.commands.setContent("<p></p>", false);
    try { localStorage.removeItem(draftKey(id)); } catch {}
    setConfirmClear(false);
    toast.success("Draft cleared");
  };

  const saveTranscriptSnapshot = async () => {
    const ed = editorRef.current; if (!ed) return;
    const plain = ed.getText().trim();
    if (!plain) return toast.message("Nothing to save.");
    setSavingTranscript(true);
    try {
      await transcriptsApi.save({
        title: `${ws?.title || "Draft"} — ${new Date().toLocaleString()}`,
        case_id: id, html: ed.getHTML(), plain_text: plain,
        language, duration_seconds: duration,
      });
      toast.success("Snapshot saved to workspace");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    } finally { setSavingTranscript(false); }
  };

  // Rename
  const startRename = () => { setRenameValue(ws?.title || ""); setRenaming(true); };
  const commitRename = async () => {
    const v = renameValue.trim();
    if (!v || v === ws?.title) { setRenaming(false); return; }
    setSavingName(true);
    try {
      const { data } = await casesApi.update(id, { title: v });
      setWs(data);
      setRenaming(false);
      toast.success("Renamed");
    } catch { toast.error("Rename failed"); }
    finally { setSavingName(false); }
  };

  // Delete workspace
  const removeWorkspace = async () => {
    try {
      await casesApi.remove(id);
      try { localStorage.removeItem(draftKey(id)); } catch {}
      toast.success("Workspace deleted");
      nav("/workspaces");
    } catch { toast.error("Delete failed"); }
  };

  // Documents
  const onFile = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setUploading(true);
    for (const f of files) {
      try {
        await documentsApi.upload(id, f);
        toast.success(`Uploaded ${f.name}`);
      } catch (e) {
        toast.error(`${f.name}: ${e?.response?.data?.detail || "upload failed"}`);
      }
    }
    setUploading(false);
    reload();
  };
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.dataTransfer?.files?.length) onFile(e.dataTransfer.files);
  };
  const preventDefault = (e) => { e.preventDefault(); e.stopPropagation(); };

  const removeDoc = async (docId) => {
    if (!confirm("Remove this reference file? It will also be removed from the AI's reference set.")) return;
    try { await documentsApi.remove(id, docId); toast.success("Removed"); reload(); }
    catch { toast.error("Remove failed"); }
  };

  if (!ws) return <div className="text-sm text-[#71717A] dark:text-[#64748B]"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Loading workspace…</div>;

  const hasRefs = docs.length > 0;

  return (
    <div>
      <button onClick={() => nav("/workspaces")} className="text-xs text-[#71717A] dark:text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#E2E8F0] inline-flex items-center gap-1 mb-3"
        data-testid="back-to-workspaces">
        <ArrowLeft className="h-3.5 w-3.5" /> All workspaces
      </button>

      {/* Editable header */}
      <div className="flex items-end justify-between gap-4 mb-8" data-testid="workspace-header">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.25em] text-[#71717A] dark:text-[#64748B] mb-2">
            Workspace {hasRefs ? `· ${docs.length} reference file${docs.length !== 1 ? "s" : ""}` : "· no references yet"}
          </div>
          {renaming ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus data-testid="workspace-rename-input"
                value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && commitRename()}
                className="font-serif-heading text-2xl sm:text-3xl font-bold tracking-tight bg-transparent border-b-2 border-[#0F172A] dark:border-[#E2E8F0] text-[#0F172A] dark:text-[#E2E8F0] outline-none min-w-[300px]"
              />
              <Btn onClick={commitRename} disabled={savingName} data-testid="workspace-rename-save">
                {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save
              </Btn>
              <Btn variant="outline" onClick={() => setRenaming(false)}>Cancel</Btn>
            </div>
          ) : (
            <button onClick={startRename}
              data-testid="workspace-title"
              className="group text-left inline-flex items-center gap-2 font-serif-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#E2E8F0] leading-tight"
              title="Click to rename">
              {ws.title}
              <Pencil className="h-4 w-4 opacity-0 group-hover:opacity-100 text-[#71717A] dark:text-[#64748B] transition-opacity" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2 flex-shrink-0">
          <Btn onClick={saveTranscriptSnapshot} disabled={savingTranscript} data-testid="btn-save-snapshot">
            {savingTranscript ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save snapshot
          </Btn>
          <Btn variant="danger" onClick={() => setConfirmDelete(true)} data-testid="btn-delete-workspace">
            <Trash2 className="h-4 w-4" /> Delete
          </Btn>
        </div>
      </div>

      {!supported && (
        <div data-testid="unsupported-warning"
          className="mb-6 flex items-start gap-3 rounded-md border border-[#F59E0B]/40 bg-[#FEF3C7] dark:bg-[#78350F]/40 px-4 py-3 text-sm text-[#78350F] dark:text-[#FEF3C7]">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <div>Your browser doesn't support the Web Speech API. Use <strong>Chrome</strong> or <strong>Edge</strong> on desktop for live dictation. You can still type / paste and export.</div>
        </div>
      )}

      <RecorderControls
        mics={mics} selectedMic={selectedMic} onMicChange={setSelectedMic}
        language={language} onLanguageChange={setLanguage} languages={LANGUAGES}
        status={status} interim={interim}
        onRecord={handleRecord} onPause={handlePause} onResume={handleResume} onStop={handleStop}
        supported={supported}
        onAudioUpload={handleAudioUpload}
        isUploadingAudio={audioUploading}
      />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        {/* Editor */}
        <section className="bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] rounded-lg shadow-sm">
          <RichTextEditor
            ref={editorRef}
            onAutosave={handleAutosave}
            interim={interim}
            initialHtml={getInitialHtml()}
          />
          <div className="flex items-center justify-between px-6 py-3 border-t border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#0F172A] rounded-b-lg">
            <span data-testid="autosave-status" className="text-xs text-[#71717A] dark:text-[#64748B]">
              {autosaveMsg || "Draft autosaves as you type"}
            </span>
            <span className="text-xs text-[#71717A] dark:text-[#64748B]">
              {languageLabel} · <span className="tabular-nums">{Math.floor(duration / 60)}m {duration % 60}s</span>
            </span>
          </div>
        </section>

        {/* Right column: References + AI */}
        <div className="space-y-4">
          {/* References panel */}
          <div
            data-testid="references-panel"
            onDrop={onDrop} onDragOver={preventDefault} onDragEnter={preventDefault}
            className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
            <div className="px-5 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#0F172A] dark:text-[#E2E8F0]" />
                <h3 className="font-serif-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Reference files
                </h3>
              </div>
              <label
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
                data-testid="upload-ref-btn">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload
                <input type="file" multiple accept=".pdf,.docx,.txt" className="hidden"
                  onChange={(e) => { onFile(e.target.files); e.target.value = ""; }}
                  data-testid="upload-ref-input" />
              </label>
            </div>
            {docs.length === 0 ? (
              <div className="p-5 text-xs text-[#71717A] dark:text-[#64748B]">
                Drop PDF, DOCX or TXT files here — the AI will read them when you use skills or ground answers.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-[#F4F4F5] dark:divide-[#1F2937]">
                {docs.map((d) => (
                  <div key={d.id || d._id} data-testid={`ref-row-${d.id || d._id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-[#FAFAFA] dark:hover:bg-[#0F172A] transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">
                        {d.original_name}
                      </div>
                      <div className="text-[10px] text-[#71717A] dark:text-[#64748B] mt-0.5">
                        {(d.size_bytes / 1024).toFixed(0)} KB · {d.chunks_count} chunks
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <a href={documentsApi.downloadUrl(id, d.id || d._id) + `?_=${Date.now()}`} target="_blank" rel="noreferrer"
                        className="p-1 text-[#71717A] dark:text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#E2E8F0]">
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button onClick={() => removeDoc(d.id || d._id)} data-testid={`ref-delete-${d.id || d._id}`}
                        className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/30 rounded">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="px-5 py-3 border-t border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#0F172A] text-[10px] text-[#71717A] dark:text-[#64748B]">
              Max 25MB each · PDF · DOCX · TXT · scoped to this workspace only
            </div>
          </div>

          {/* AI Skills panel — grounds on this workspace's references when "Use references" is on */}
          <AISkillsPanel editor={editorRef.current} caseId={id} />
        </div>
      </div>

      {/* Action row */}
      <section className="mt-6 flex flex-wrap gap-3">
        <button data-testid="grammar-check-btn" onClick={handleGrammarCheck} disabled={aiLoading}
          className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60">
          {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Grammar Check
        </button>
        <button data-testid="copy-clipboard-btn" onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors">
          <Copy className="h-4 w-4" /> Copy
        </button>
        <button data-testid="save-pdf-btn" onClick={handleExportPdf}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors">
          <FileDown className="h-4 w-4" /> PDF
        </button>
        <button data-testid="save-docx-btn" onClick={handleExportDocx}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors">
          <FileDown className="h-4 w-4" /> DOCX
        </button>
        <button data-testid="clear-transcript-btn" onClick={() => setConfirmClear(true)}
          className="ml-auto inline-flex items-center gap-2 rounded-md border border-[#DC2626]/30 bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/30 transition-colors">
          <Trash2 className="h-4 w-4" /> Clear draft
        </button>
      </section>

      <p className="mt-8 text-[11px] leading-relaxed text-[#71717A] dark:text-[#64748B] max-w-3xl">
        AI-generated content is only a drafting aid. Please review and validate all legal content before use.
      </p>

      {/* Clear draft confirm */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div data-testid="clear-confirm-dialog"
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg p-6">
            <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Clear this draft?</h3>
            <p className="mt-3 text-sm text-[#52525B] dark:text-[#94A3B8]">
              The editor and this workspace's autosaved draft will be cleared. Reference files and saved snapshots are unaffected.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button data-testid="clear-cancel-btn" onClick={() => setConfirmClear(false)}
                className="rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-4 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors">
                Cancel
              </button>
              <button data-testid="clear-confirm-btn" onClick={handleClear}
                className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors">
                Yes, clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete workspace confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div data-testid="delete-workspace-dialog"
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg p-6">
            <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Delete this workspace?</h3>
            <p className="mt-3 text-sm text-[#52525B] dark:text-[#94A3B8]">
              All reference files ({docs.length}) and saved snapshots will be permanently deleted. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(false)}
                className="rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-4 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors">
                Cancel
              </button>
              <button data-testid="delete-workspace-confirm" onClick={removeWorkspace}
                className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors">
                Yes, delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
