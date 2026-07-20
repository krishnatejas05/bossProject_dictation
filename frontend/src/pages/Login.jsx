import { useState } from "react";
import axios from "axios";
import { Scale, Lock, User, Loader2 } from "lucide-react";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) return;
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/auth/login`, {
        username,
        password,
      });
      toast.success(`Welcome, ${data.display_name}`);
      onLogin(data);
    } catch (err) {
      const msg =
        err?.response?.data?.detail || "Login failed. Please try again.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Marble background */}
      <img
        src="https://images.unsplash.com/photo-1566041510394-cf7c8fe21800?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzR8MHwxfHNlYXJjaHwyfHxtYXJibGUlMjB0ZXh0dXJlJTIwbWluaW1hbHxlbnwwfHx8fDE3ODQ1NDg4NjN8MA&ixlib=rb-4.1.0&q=85"
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover opacity-20 z-0 select-none pointer-events-none"
      />
      <div className="absolute inset-0 bg-[#F8F9FA]/70 z-0" />

      <div className="relative z-10 min-h-screen flex">
        {/* Left brand strip */}
        <div className="hidden lg:flex flex-col justify-between w-1/2 p-14 border-r border-[#E4E4E7] bg-white/60 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-[#0F172A] text-white grid place-items-center">
              <Scale className="h-5 w-5" />
            </div>
            <span className="font-serif-heading text-xl font-bold tracking-tight text-[#0F172A]">
              Legal Dictation Assistant
            </span>
          </div>

          <div className="max-w-md">
            <p className="text-xs uppercase tracking-[0.25em] text-[#71717A] mb-4">
              For practicing advocates
            </p>
            <h1 className="font-serif-heading text-4xl lg:text-5xl font-bold text-[#0F172A] leading-[1.1] tracking-tight">
              Dictate. Draft.
              <br />
              Deliver — without losing a word.
            </h1>
            <p className="mt-6 text-base text-[#52525B] leading-relaxed">
              Long-form legal dictation in Indian English and Kannada, with
              live transcription, autosave, and one-click export to PDF and
              DOCX.
            </p>
          </div>

          <div className="text-xs text-[#71717A]">
            Prototype build · Local-only storage · No transcripts leave your
            browser
          </div>
        </div>

        {/* Right auth panel */}
        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div
            data-testid="login-card"
            className="w-full max-w-md bg-white border border-[#E4E4E7] rounded-lg shadow-sm p-8 sm:p-10"
          >
            <div className="lg:hidden flex items-center gap-3 mb-8">
              <div className="h-10 w-10 rounded-md bg-[#0F172A] text-white grid place-items-center">
                <Scale className="h-5 w-5" />
              </div>
              <span className="font-serif-heading text-lg font-bold text-[#0F172A]">
                Legal Dictation Assistant
              </span>
            </div>

            <p className="text-xs uppercase tracking-[0.25em] text-[#71717A] mb-2">
              Sign in
            </p>
            <h2 className="font-serif-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Advocate access
            </h2>
            <p className="mt-2 text-sm text-[#52525B]">
              Use your firm credentials. Prototype demo:{" "}
              <span className="font-mono text-[#0F172A]">lawyer</span> /{" "}
              <span className="font-mono text-[#0F172A]">lawyer123</span>
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="username"
                  className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]"
                >
                  Username
                </label>
                <div className="mt-2 flex items-center gap-2 border border-[#E4E4E7] rounded-md px-3 py-2.5 bg-white focus-within:ring-2 focus-within:ring-[#0F172A] focus-within:ring-offset-2 transition-shadow">
                  <User className="h-4 w-4 text-[#71717A]" />
                  <input
                    id="username"
                    data-testid="login-username-input"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA]"
                    placeholder="lawyer"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]"
                >
                  Password
                </label>
                <div className="mt-2 flex items-center gap-2 border border-[#E4E4E7] rounded-md px-3 py-2.5 bg-white focus-within:ring-2 focus-within:ring-[#0F172A] focus-within:ring-offset-2 transition-shadow">
                  <Lock className="h-4 w-4 text-[#71717A]" />
                  <input
                    id="password"
                    data-testid="login-password-input"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA]"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="login-submit-button"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-3 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:ring-offset-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in…
                  </>
                ) : (
                  <>Enter chambers</>
                )}
              </button>
            </form>

            <p className="mt-8 text-[11px] leading-relaxed text-[#71717A]">
              This prototype stores your transcript locally in the browser.
              For production use, transcripts should be encrypted and stored on
              a secure backend with per-user audit logs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
