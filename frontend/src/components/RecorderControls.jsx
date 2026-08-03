import { AudioLines, Loader2, Mic, Play, Pause, Square, RotateCcw } from "lucide-react";

const STATUS_CONFIG = {
  idle: { label: "Idle", color: "bg-[#A1A1AA]" },
  recording: { label: "Recording", color: "bg-[#DC2626]" },
  paused: { label: "Paused", color: "bg-[#D97706]" },
  stopped: { label: "Stopped", color: "bg-[#0F172A]" },
};

export default function RecorderControls({
  mics,
  selectedMic,
  onMicChange,
  language,
  onLanguageChange,
  languages,
  status,
  interim,
  onRecord,
  onPause,
  onResume,
  onStop,
  supported,
  onAudioUpload,
  isUploadingAudio,
}) {
  const s = STATUS_CONFIG[status] || STATUS_CONFIG.idle;
  const isRecording = status === "recording";
  const isPaused = status === "paused";

  return (
    <section className="bg-white dark:bg-[#111827] border border-[#E4E4E7] dark:border-[#1F2937] rounded-lg shadow-sm p-5">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_auto] gap-5 items-end">
        {/* Mic */}
        <div>
          <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
            Microphone
          </label>
          <div className="mt-2 flex items-center gap-2 border border-[#E4E4E7] dark:border-[#1F2937] rounded-md px-3 py-2 bg-white dark:bg-[#111827]">
            <Mic className="h-4 w-4 text-[#71717A] dark:text-[#64748B] flex-shrink-0" />
            <select
              data-testid="mic-select"
              value={selectedMic}
              onChange={(e) => onMicChange(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm text-[#0F172A] dark:text-[#E2E8F0]"
            >
              {mics.length === 0 && (
                <option value="default">System default microphone</option>
              )}
              {mics.map((m) => (
                <option key={m.deviceId || "default"} value={m.deviceId || "default"}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Language */}
        <div>
          <label className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
            Dictation language
          </label>
          <div className="mt-2 border border-[#E4E4E7] dark:border-[#1F2937] rounded-md px-3 py-2 bg-white dark:bg-[#111827]">
            <select
              data-testid="language-select"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-[#0F172A] dark:text-[#E2E8F0]"
            >
              {languages.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status pill */}
        <div className="flex items-center gap-3 justify-start lg:justify-end">
          <div
            data-testid="recording-status"
            className="inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-1.5"
            role="status"
            aria-live="polite"
          >
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${s.color} ${
                isRecording ? "rec-dot" : ""
              }`}
            />
            <span className="text-xs font-medium text-[#0F172A] dark:text-[#E2E8F0]">
              {s.label}
            </span>
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          data-testid="record-button"
          onClick={onRecord}
          disabled={!supported || isRecording}
          className="inline-flex items-center gap-2 rounded-md bg-[#DC2626] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#B91C1C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Play className="h-4 w-4" />
          Record
        </button>
        <button
          data-testid="pause-button"
          onClick={onPause}
          disabled={!isRecording}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Pause className="h-4 w-4" />
          Pause
        </button>
        <button
          data-testid="resume-button"
          onClick={onResume}
          disabled={!isPaused}
          className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw className="h-4 w-4" />
          Resume
        </button>
        <button
          data-testid="stop-button"
          onClick={onStop}
          disabled={!isRecording && !isPaused}
          className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Square className="h-4 w-4" />
          Stop
        </button>

        <label
          data-testid="upload-audio-btn"
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors"
        >
          {isUploadingAudio ? <Loader2 className="h-4 w-4 animate-spin" /> : <AudioLines className="h-4 w-4" />}
          {isUploadingAudio ? "Transcribing..." : "Transcribe audio"}
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.mpeg,.mp4,.flac,.aac"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onAudioUpload(file);
              e.target.value = "";
            }}
          />
        </label>

        {/* Interim text preview */}
        {interim && (
          <div
            data-testid="interim-text"
            className="ml-2 flex-1 min-w-0 truncate rounded-md border border-dashed border-[#E4E4E7] dark:border-[#1F2937] bg-[#FAFAFA] dark:bg-[#111827] px-3 py-2 text-xs text-[#71717A] dark:text-[#64748B] italic"
          >
            {interim}
          </div>
        )}
      </div>
    </section>
  );
}
