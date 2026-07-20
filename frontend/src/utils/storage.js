// Simple wrapper around localStorage for transcript + settings.
// Autosave preserves the editor's HTML (formatting is retained).

const TRANSCRIPT_KEY = "lda_transcript_html";
const SETTINGS_KEY = "lda_settings";

export const storage = {
  getTranscript() {
    return localStorage.getItem(TRANSCRIPT_KEY) || "";
  },
  saveTranscript(html) {
    try {
      localStorage.setItem(TRANSCRIPT_KEY, html || "");
      return true;
    } catch {
      return false;
    }
  },
  clearTranscript() {
    localStorage.removeItem(TRANSCRIPT_KEY);
  },
  getSettings() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    } catch {
      return {};
    }
  },
  saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings || {}));
  },
};
