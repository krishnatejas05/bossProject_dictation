import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Scale, Lock, Mail, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";

export default function Login() {
  const [email, setEmail] = useState("lawyer@dictly.legal");
  const [password, setPassword] = useState("Lawyer@12345");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const submit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    try {
      const { data } = await authApi.login(email.trim().toLowerCase(), password);
      setAuth(data);
      toast.success(`Welcome, ${data.user.display_name}`);
      nav("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#F8F9FA]">
      <img
        src="https://images.unsplash.com/photo-1566041510394-cf7c8fe21800?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzR8MHwxfHNlYXJjaHwyfHxtYXJibGUlMjB0ZXh0dXJlJTIwbWluaW1hbHxlbnwwfHx8fDE3ODQ1NDg4NjN8MA&ixlib=rb-4.1.0&q=85"
        alt="" aria-hidden
        className="absolute inset-0 h-full w-full object-cover opacity-20 z-0 select-none pointer-events-none"
      />
      <div className="absolute inset-0 bg-[#F8F9FA]/70 z-0" />

      <div className="relative z-10 min-h-screen flex">
        <div className="hidden lg:flex flex-col justify-between w-1/2 p-14 border-r border-[#E4E4E7] bg-white/60 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-[#0F172A] text-white grid place-items-center">
              <Scale className="h-5 w-5" />
            </div>
            <span className="font-serif-heading text-xl font-bold tracking-tight text-[#0F172A]">
              Dictly Legal
            </span>
          </div>

          <div className="max-w-md">
            <p className="text-xs uppercase tracking-[0.25em] text-[#71717A] mb-4">
              An AI Legal Operating System
            </p>
            <h1 className="font-serif-heading text-4xl lg:text-5xl font-bold text-[#0F172A] leading-[1.05] tracking-tight">
              Dictate. Draft.<br />Ground every word in your case.
            </h1>
            <p className="mt-6 text-base text-[#52525B] leading-relaxed">
              End-to-end dictation, case knowledge base, RAG-powered drafting,
              legal skills — for advocates, assistants and firms in India.
            </p>
          </div>

          <div className="text-xs text-[#71717A]">
            Demo access: lawyer@dictly.legal / Lawyer@12345 ·{" "}
            admin@dictly.legal / Admin@12345
          </div>
        </div>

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
                Dictly Legal
              </span>
            </div>

            <p className="text-xs uppercase tracking-[0.25em] text-[#71717A] mb-2">
              Sign in
            </p>
            <h2 className="font-serif-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Advocate access
            </h2>
            <p className="mt-2 text-sm text-[#52525B]">
              Sign in to your firm workspace.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <label className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">
                  Email
                </label>
                <div className="mt-2 flex items-center gap-2 border border-[#E4E4E7] rounded-md px-3 py-2.5 bg-white focus-within:ring-2 focus-within:ring-[#0F172A] focus-within:ring-offset-2 transition-shadow">
                  <Mail className="h-4 w-4 text-[#71717A]" />
                  <input
                    data-testid="login-email-input"
                    type="email" autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA]"
                    placeholder="you@firm.com"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">
                  Password
                </label>
                <div className="mt-2 flex items-center gap-2 border border-[#E4E4E7] rounded-md px-3 py-2.5 bg-white focus-within:ring-2 focus-within:ring-[#0F172A] focus-within:ring-offset-2 transition-shadow">
                  <Lock className="h-4 w-4 text-[#71717A]" />
                  <input
                    data-testid="login-password-input"
                    type="password" autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#A1A1AA]"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="login-submit-btn"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-3 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60"
              >
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Signing in…</> : <>Enter chambers</>}
              </button>
            </form>

            <div className="mt-6 flex justify-between text-xs text-[#52525B]">
              <Link to="/register" data-testid="link-register" className="hover:text-[#0F172A]">
                Create an account
              </Link>
              <span>Need help? support@dictly.legal</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
