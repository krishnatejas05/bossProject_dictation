// Wrapper around browser SpeechRecognition (Chrome/Edge WebKit).
// Designed for long dictation sessions:
// - Uses continuous + interim results.
// - Auto-restarts on unexpected end while the user is still in "recording" state.
//
// Callbacks:
//   onFinal(text)     : final chunk of text (append to editor)
//   onInterim(text)   : latest interim text (shown as ghost / status)
//   onStatus(status)  : "idle" | "recording" | "paused" | "stopped"
//   onError(msg)      : recoverable errors

export function isSpeechSupported() {
  return (
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function createSpeechController({ onFinal, onInterim, onStatus, onError }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    throw new Error("Speech Recognition not supported in this browser.");
  }

  let recognition = null;
  let desired = "idle"; // "recording" | "paused" | "stopped" | "idle"
  let language = "en-IN";
  let restartTimer = null;

  const build = () => {
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = language;
    r.maxAlternatives = 1;

    r.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          final += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      if (final && onFinal) onFinal(final);
      if (onInterim) onInterim(interim);
    };

    r.onerror = (e) => {
      // "no-speech" and "aborted" are common during long sessions — ignore gracefully.
      const msg = e?.error || "unknown";
      if (msg !== "no-speech" && msg !== "aborted") {
        if (onError) onError(msg);
      }
    };

    r.onend = () => {
      // Auto-restart when we still want to be recording.
      if (desired === "recording") {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
          try {
            r.start();
          } catch {
            // If start() throws because it's already running, ignore.
          }
        }, 250);
      } else if (desired === "stopped" || desired === "idle") {
        if (onStatus) onStatus(desired);
      }
    };

    return r;
  };

  return {
    setLanguage(lang) {
      language = lang;
      if (recognition) {
        recognition.lang = lang;
      }
    },
    start() {
      if (!recognition) recognition = build();
      recognition.lang = language;
      desired = "recording";
      try {
        recognition.start();
      } catch {
        // Already started — ignore.
      }
      if (onStatus) onStatus("recording");
    },
    pause() {
      desired = "paused";
      try {
        recognition && recognition.stop();
      } catch {}
      if (onStatus) onStatus("paused");
    },
    resume() {
      if (!recognition) recognition = build();
      desired = "recording";
      try {
        recognition.start();
      } catch {}
      if (onStatus) onStatus("recording");
    },
    stop() {
      desired = "stopped";
      clearTimeout(restartTimer);
      try {
        recognition && recognition.stop();
      } catch {}
      if (onInterim) onInterim("");
      if (onStatus) onStatus("stopped");
    },
    destroy() {
      desired = "idle";
      clearTimeout(restartTimer);
      try {
        recognition && recognition.abort();
      } catch {}
      recognition = null;
    },
  };
}
