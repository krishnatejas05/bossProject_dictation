import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Mic, Play, Pause, Square, RotateCcw, Sparkles, Copy, FileDown, Trash2,
  AlertTriangle, Loader2, Save, FolderKanban,
} from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import RecorderControls from "@/components/RecorderControls";
import AISkillsPanel from "@/components/AISkillsPanel";
import { PageHeader, Btn } from "@/components/ui-kit";
import { storage } from "@/utils/storage";
import { requestMicPermission, listMicrophones } from "@/utils/microphone";
import { createSpeechController, isSpeechSupported } from "@/utils/speechRecognition";
import { cleanupHtmlPreservingTags } from "@/utils/grammarCheck";
import { exportToPdf } from "@/utils/exportPdf";
import { exportToDocx } from "@/utils/exportDocx";
import { grammarApi, casesApi, transcriptsApi } from "@/lib/api";

const LANGUAGES = [
  { value: "en-IN", label: "English (India)" },
  { value: "kn-IN", label: "ಕನ್ನಡ · Kannada (India)" },
];

export default function DictationPage() {
  const [params, setParams] = useSearchParams();
  const caseId = params.get("case");
  const nav = useNavigate();
  const [caseObj, setCaseObj] = useState(null);
  const [cases, setCases] = useState([]);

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
  const [supported] = useState(isSpeechSupported());
  const [micPermission, setMicPermission] = useState(null);
  const [duration, setDuration] = useState(0); // seconds accumulated recording

  const editorRef = useRef(null);
  const speechRef = useRef(null);
  const startedAt = useRef(null);

  const languageLabel = useMemo(() => LANGUAGES.find((l) => l.value === language)?.label || language, [language]);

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
    casesApi.list().then((r) => setCases(r.data)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!caseId) { setCaseObj(null); return; }
    casesApi.get(caseId).then((r) => setCaseObj(r.data)).catch(() => setCaseObj(null));
  }, [caseId]);

  useEffect(() => { storage.saveSettings({ micId: selectedMic, language }); }, [selectedMic, language]);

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
    storage.saveTranscript(html);
    const now = new Date();
    setAutosaveMsg(`Saved locally · ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`);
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
    ed.commands.setContent(cleanupHtmlPreservingTags(html), false);
    if (language !== "en-IN") return toast.success("Applied basic cleanup. AI polish is English-only.");
    setAiLoading(true);
    try {
      const { data } = await grammarApi.cleanup(ed.getText(), language);
      if (data?.cleaned && data.cleaned !== ed.getText()) {
        const paras = data.cleaned.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
        const newHtml = paras.map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>")}</p>`).join("");
        ed.commands.setContent(newHtml || `<p>${data.cleaned}</p>`, false);
        toast.success("Grammar cleaned (AI + rules)");
      } else { toast.success("Applied basic cleanup"); }
    } catch { toast.success("Applied basic cleanup (AI unavailable)"); }
    finally { setAiLoading(false); }
  };

  const handleClear = () => {
    const ed = editorRef.current; if (!ed) return;
    ed.commands.setContent("<p></p>", false);
    storage.clearTranscript();
    setConfirmClear(false);
    toast.success("Transcript cleared");
  };

  const saveTranscriptToCase = async () => {
    if (!caseId) return toast.error("Attach a case first to save the transcript.");
    const ed = editorRef.current; if (!ed) return;
    const plain = ed.getText().trim();
    if (!plain) return toast.message("Nothing to save.");
    setSavingTranscript(true);
    try {
      await transcriptsApi.save({
        title: `${caseObj?.title || "Dictation"} — ${new Date().toLocaleString()}`,
        case_id: caseId, html: ed.getHTML(), plain_text: plain,
        language, duration_seconds: duration,
      });
      toast.success("Transcript saved to case");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    } finally { setSavingTranscript(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow={caseObj ? `Dictation · ${caseObj.case_number || "no case number"}` : "Dictation"}
        title={caseObj ? caseObj.title : "New dictation"}
        subtitle="Long-form legal dictation in Indian English & Kannada. Autosaves locally as you speak."
        actions={
          <>
            {caseObj && (
              <Btn variant="outline" onClick={() => nav(`/cases/${caseId}`)} data-testid="btn-back-to-case">
                <FolderKanban className="h-4 w-4" /> Case overview
              </Btn>
            )}
            {caseId && (
              <Btn onClick={saveTranscriptToCase} disabled={savingTranscript} data-testid="btn-save-transcript">
                {savingTranscript ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save to case
              </Btn>
            )}
          </>
        }
        testId="dictation-header"
      />

      {/* Case selector when none is set */}
      {!caseId && (
        <div className="mb-6 rounded-md border border-dashed border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-4 flex items-center gap-3">
          <FolderKanban className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />
          <span className="text-sm text-[#52525B] dark:text-[#94A3B8]">
            Attach this dictation to a case to enable RAG and save the transcript.
          </span>
          <select
            data-testid="attach-case-select"
            className="ml-auto text-sm border border-[#E4E4E7] dark:border-[#1F2937] rounded-md px-2 py-1.5 bg-white dark:bg-[#111827]"
            onChange={(e) => e.target.value && setParams({ case: e.target.value })}
            defaultValue=""
          >
            <option value="" disabled>Choose case…</option>
            {cases.map((c) => (
              <option key={c.id || c._id} value={c.id || c._id}>{c.title}</option>
            ))}
          </select>
        </div>
      )}

      {!supported && (
        <div data-testid="unsupported-warning"
          className="mb-6 flex items-start gap-3 rounded-md border border-[#F59E0B]/40 bg-[#FEF3C7] px-4 py-3 text-sm text-[#78350F]">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <div>Your browser doesn't support the Web Speech API. Use <strong>Chrome</strong> or <strong>Edge</strong> on desktop.</div>
        </div>
      )}

      <RecorderControls
        mics={mics} selectedMic={selectedMic} onMicChange={setSelectedMic}
        language={language} onLanguageChange={setLanguage} languages={LANGUAGES}
        status={status} interim={interim}
        onRecord={handleRecord} onPause={handlePause} onResume={handleResume} onStop={handleStop}
        supported={supported}
      />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <section className="bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] rounded-lg shadow-sm">
          <RichTextEditor
            ref={editorRef} onAutosave={handleAutosave} interim={interim}
            initialHtml={storage.getTranscript()}
          />
          <div className="flex items-center justify-between px-6 py-3 border-t border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#111827] rounded-b-lg">
            <span data-testid="autosave-status" className="text-xs text-[#71717A] dark:text-[#64748B]">
              {autosaveMsg || "Autosave ready"}
            </span>
            <span className="text-xs text-[#71717A] dark:text-[#64748B]">
              Language: <span className="text-[#0F172A] dark:text-[#E2E8F0]">{languageLabel}</span> · Duration:{" "}
              <span className="text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">{Math.floor(duration / 60)}m {duration % 60}s</span>
            </span>
          </div>
        </section>

        <AISkillsPanel editor={editorRef.current} caseId={caseId} />
      </div>

      <section className="mt-6 flex flex-wrap gap-3">
        <button data-testid="grammar-check-btn" onClick={handleGrammarCheck} disabled={aiLoading}
          className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60">
          {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Grammar Check
        </button>
        <button data-testid="copy-clipboard-btn" onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
          <Copy className="h-4 w-4" /> Copy to Clipboard
        </button>
        <button data-testid="save-pdf-btn" onClick={handleExportPdf}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
          <FileDown className="h-4 w-4" /> Save as PDF
        </button>
        <button data-testid="save-docx-btn" onClick={handleExportDocx}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
          <FileDown className="h-4 w-4" /> Save as DOCX
        </button>
        <button data-testid="clear-transcript-btn" onClick={() => setConfirmClear(true)}
          className="ml-auto inline-flex items-center gap-2 rounded-md border border-[#DC2626]/30 bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors">
          <Trash2 className="h-4 w-4" /> Clear
        </button>
      </section>

      <p className="mt-8 text-[11px] leading-relaxed text-[#71717A] dark:text-[#64748B] max-w-3xl">
        AI-generated content is only a drafting aid. Please review and validate all legal content before use.
      </p>

      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div data-testid="clear-confirm-dialog"
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] shadow-lg p-6">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-[#FEE2E2] text-[#DC2626] grid place-items-center">
                <Trash2 className="h-4 w-4" />
              </div>
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Clear this transcript?</h3>
            </div>
            <p className="mt-3 text-sm text-[#52525B] dark:text-[#94A3B8]">
              This clears the editor and local browser storage. Any transcript saved to a case is unaffected.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button data-testid="clear-cancel-btn" onClick={() => setConfirmClear(false)}
                className="rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-4 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors">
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
    </div>
  );
}
