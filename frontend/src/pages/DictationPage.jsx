import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Scale,
  LogOut,
  Mic,
  Play,
  Pause,
  Square,
  RotateCcw,
  Sparkles,
  Copy,
  FileDown,
  Trash2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import RecorderControls from "@/components/RecorderControls";
import { storage } from "@/utils/storage";
import { requestMicPermission, listMicrophones } from "@/utils/microphone";
import {
  createSpeechController,
  isSpeechSupported,
} from "@/utils/speechRecognition";
import { cleanupHtmlPreservingTags } from "@/utils/grammarCheck";
import { exportToPdf } from "@/utils/exportPdf";
import { exportToDocx } from "@/utils/exportDocx";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const LANGUAGES = [
  { value: "en-IN", label: "English (India)" },
  { value: "kn-IN", label: "ಕನ್ನಡ · Kannada (India)" },
];

export default function DictationPage({ user, onLogout }) {
  const initialSettings = storage.getSettings();

  const [mics, setMics] = useState([]);
  const [selectedMic, setSelectedMic] = useState(
    initialSettings.micId || "default",
  );
  const [language, setLanguage] = useState(initialSettings.language || "en-IN");
  const [status, setStatus] = useState("idle"); // idle|recording|paused|stopped
  const [interim, setInterim] = useState("");
  const [autosaveMsg, setAutosaveMsg] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [supported] = useState(isSpeechSupported());
  const [micPermission, setMicPermission] = useState(null); // null|true|false

  const editorRef = useRef(null); // exposes tiptap editor instance
  const speechRef = useRef(null);

  const languageLabel = useMemo(
    () => LANGUAGES.find((l) => l.value === language)?.label || language,
    [language],
  );

  // ----- Mic setup -----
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

  // ----- Persist settings -----
  useEffect(() => {
    storage.saveSettings({ micId: selectedMic, language });
  }, [selectedMic, language]);

  // ----- Speech controller lifecycle -----
  useEffect(() => {
    if (!supported) return;
    speechRef.current = createSpeechController({
      onFinal: (text) => {
        if (!text) return;
        const editor = editorRef.current;
        if (!editor) return;
        // Insert final chunk at end of doc with trailing space
        const trimmed = text.replace(/\s+/g, " ").trim();
        if (!trimmed) return;
        editor.commands.focus("end");
        editor.commands.insertContent(trimmed + " ");
      },
      onInterim: (text) => setInterim(text),
      onStatus: (s) => setStatus(s),
      onError: (msg) => {
        toast.error(`Recognition: ${msg}`);
      },
    });
    return () => {
      speechRef.current && speechRef.current.destroy();
    };
  }, [supported]);

  useEffect(() => {
    if (speechRef.current) speechRef.current.setLanguage(language);
  }, [language]);

  // ----- Handlers -----
  const handleRecord = async () => {
    if (!supported) {
      toast.error("Speech recognition not supported in this browser.");
      return;
    }
    if (micPermission === false) {
      const granted = await requestMicPermission();
      setMicPermission(granted);
      if (!granted) {
        toast.error("Microphone permission is required to record.");
        return;
      }
    }
    speechRef.current.start();
  };
  const handlePause = () => speechRef.current && speechRef.current.pause();
  const handleResume = () => speechRef.current && speechRef.current.resume();
  const handleStop = () => speechRef.current && speechRef.current.stop();

  const handleAutosave = (html) => {
    storage.saveTranscript(html);
    const now = new Date();
    setAutosaveMsg(
      `Saved locally · ${now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}`,
    );
  };

  const handleCopy = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    const text = editor.getText();
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied transcript to clipboard");
    } catch {
      toast.error("Could not access clipboard");
    }
  };

  const handleExportPdf = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = editor.getHTML();
    try {
      await exportToPdf({ html, language: languageLabel });
      toast.success("PDF downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Failed to export PDF");
    }
  };

  const handleExportDocx = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = editor.getHTML();
    try {
      await exportToDocx({ html, language: languageLabel });
      toast.success("DOCX downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Failed to export DOCX");
    }
  };

  const handleGrammarCheck = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = editor.getHTML();
    const plain = editor.getText().trim();
    if (!plain) {
      toast.message("Nothing to clean up yet.");
      return;
    }

    // First: apply rule-based cleanup instantly on the HTML (preserves formatting)
    const ruleCleaned = cleanupHtmlPreservingTags(html);
    editor.commands.setContent(ruleCleaned, false);

    if (language !== "en-IN") {
      toast.success("Applied basic cleanup. AI polish is English-only.");
      return;
    }

    // Then: ask backend for AI polish (English only, preserves legal meaning)
    setAiLoading(true);
    try {
      const cleanedPlain = editor.getText();
      const { data } = await axios.post(`${API}/grammar/cleanup`, {
        text: cleanedPlain,
        language,
      });
      if (data?.cleaned && data.cleaned !== cleanedPlain) {
        // Replace content while preserving paragraph structure.
        const paragraphs = data.cleaned
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        const newHtml = paragraphs
          .map(
            (p) =>
              `<p>${p
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/\n/g, "<br/>")}</p>`,
          )
          .join("");
        editor.commands.setContent(newHtml || `<p>${data.cleaned}</p>`, false);
        toast.success("Grammar cleaned (AI + rules)");
      } else {
        toast.success("Applied basic cleanup");
      }
    } catch (e) {
      console.error(e);
      toast.success("Applied basic cleanup (AI unavailable)");
    } finally {
      setAiLoading(false);
    }
  };

  const handleClear = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.commands.setContent("<p></p>", false);
    storage.clearTranscript();
    setConfirmClear(false);
    toast.success("Transcript cleared");
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-[#0F172A] text-white grid place-items-center">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <div className="font-serif-heading text-lg font-bold tracking-tight text-[#0F172A] leading-none">
                Legal Dictation Assistant
              </div>
              <div className="text-[11px] text-[#71717A] mt-0.5">
                Prototype · Local autosave
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs text-[#71717A]">Signed in as</span>
              <span className="text-sm font-medium text-[#0F172A]">
                {user?.display_name || user?.username}
              </span>
            </div>
            <button
              data-testid="logout-button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] px-3 py-2 text-sm text-[#0F172A] hover:bg-[#F4F4F5] transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {/* Support warning */}
        {!supported && (
          <div
            data-testid="unsupported-warning"
            className="mb-6 flex items-start gap-3 rounded-md border border-[#F59E0B]/40 bg-[#FEF3C7] px-4 py-3 text-sm text-[#78350F]"
          >
            <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <div>
              Your browser doesn't support the Web Speech API. Please use{" "}
              <strong>Chrome</strong> or <strong>Edge</strong> on desktop for
              live dictation. You can still type/paste and export.
            </div>
          </div>
        )}

        {/* Controls */}
        <RecorderControls
          mics={mics}
          selectedMic={selectedMic}
          onMicChange={setSelectedMic}
          language={language}
          onLanguageChange={setLanguage}
          languages={LANGUAGES}
          status={status}
          interim={interim}
          onRecord={handleRecord}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          supported={supported}
        />

        {/* Editor */}
        <section className="mt-6 bg-white border border-[#E4E4E7] rounded-lg shadow-sm">
          <RichTextEditor
            ref={editorRef}
            onAutosave={handleAutosave}
            interim={interim}
            initialHtml={storage.getTranscript()}
          />
          <div className="flex items-center justify-between px-6 py-3 border-t border-[#E4E4E7] bg-[#FAFAFA] rounded-b-lg">
            <span
              data-testid="autosave-status"
              className="text-xs text-[#71717A]"
            >
              {autosaveMsg || "Autosave ready"}
            </span>
            <span className="text-xs text-[#71717A]">
              Language: <span className="text-[#0F172A]">{languageLabel}</span>
            </span>
          </div>
        </section>

        {/* Action buttons */}
        <section className="mt-6 flex flex-wrap gap-3">
          <button
            data-testid="grammar-check-button"
            onClick={handleGrammarCheck}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60"
          >
            {aiLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Grammar Check
          </button>
          <button
            data-testid="copy-clipboard-button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F4F4F5] transition-colors"
          >
            <Copy className="h-4 w-4" />
            Copy to Clipboard
          </button>
          <button
            data-testid="save-pdf-button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F4F4F5] transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Save as PDF
          </button>
          <button
            data-testid="save-docx-button"
            onClick={handleExportDocx}
            className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F4F4F5] transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Save as DOCX
          </button>
          <button
            data-testid="clear-transcript-button"
            onClick={() => setConfirmClear(true)}
            className="ml-auto inline-flex items-center gap-2 rounded-md border border-[#DC2626]/30 bg-white px-4 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Clear Transcript
          </button>
        </section>

        <p className="mt-8 text-[11px] leading-relaxed text-[#71717A] max-w-3xl">
          Grammar Check runs a rule-based tidy on your text (spacing,
          punctuation, capitalisation) and, for English (India), also asks a
          language model to polish grammar while preserving all legal
          terminology, party names, section numbers and citations.
        </p>
      </main>

      {/* Clear confirm modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div
            data-testid="clear-confirm-dialog"
            className="w-full max-w-md rounded-lg bg-white border border-[#E4E4E7] shadow-lg p-6"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-[#FEE2E2] text-[#DC2626] grid place-items-center">
                <Trash2 className="h-4 w-4" />
              </div>
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A]">
                Clear this transcript?
              </h3>
            </div>
            <p className="mt-3 text-sm text-[#52525B]">
              This will permanently remove the current transcript from the
              editor and from local browser storage. This action cannot be
              undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                data-testid="clear-cancel-button"
                onClick={() => setConfirmClear(false)}
                className="rounded-md border border-[#E4E4E7] px-4 py-2 text-sm text-[#0F172A] hover:bg-[#F4F4F5] transition-colors"
              >
                Cancel
              </button>
              <button
                data-testid="clear-confirm-button"
                onClick={handleClear}
                className="rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors"
              >
                Yes, clear transcript
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
