import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Scale, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";

export default function Register() {
  const [form, setForm] = useState({
    display_name: "", email: "", password: "", firm_name: "", role: "lawyer",
  });
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const nav = useNavigate();

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error("Password must be at least 8 characters");
    setLoading(true);
    try {
      const { data } = await authApi.register(form);
      setAuth(data);
      toast.success("Account created");
      nav("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8F9FA] flex items-center justify-center px-6 py-12">
      <div
        data-testid="register-card"
        className="w-full max-w-lg bg-white border border-[#E4E4E7] rounded-lg shadow-sm p-8 sm:p-10"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-md bg-[#0F172A] text-white grid place-items-center">
            <Scale className="h-5 w-5" />
          </div>
          <span className="font-serif-heading text-lg font-bold text-[#0F172A]">Dictly Legal</span>
        </div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#71717A] mb-2">Create account</p>
        <h2 className="font-serif-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
          Join Dictly Legal
        </h2>
        <p className="mt-2 text-sm text-[#52525B]">Every account starts on the Free plan — no card required.</p>

        <form onSubmit={submit} className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="col-span-1 sm:col-span-2">
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">Full name</span>
            <input data-testid="reg-name" required value={form.display_name} onChange={upd("display_name")}
              className="mt-2 w-full rounded-md border border-[#E4E4E7] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">Email</span>
            <input data-testid="reg-email" type="email" required value={form.email} onChange={upd("email")}
              className="mt-2 w-full rounded-md border border-[#E4E4E7] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">Password</span>
            <input data-testid="reg-password" type="password" required minLength={8} value={form.password} onChange={upd("password")}
              className="mt-2 w-full rounded-md border border-[#E4E4E7] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">Firm (optional)</span>
            <input data-testid="reg-firm" value={form.firm_name} onChange={upd("firm_name")}
              className="mt-2 w-full rounded-md border border-[#E4E4E7] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A]" />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B]">Role</span>
            <select data-testid="reg-role" value={form.role} onChange={upd("role")}
              className="mt-2 w-full rounded-md border border-[#E4E4E7] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A] bg-white">
              <option value="lawyer">Lawyer</option>
              <option value="assistant">Legal assistant</option>
            </select>
          </label>

          <button
            type="submit" data-testid="reg-submit"
            disabled={loading}
            className="col-span-1 sm:col-span-2 mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-3 text-sm font-medium text-white hover:bg-[#1E293B] transition-colors disabled:opacity-60"
          >
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-xs text-[#52525B]">
          Already have an account?{" "}
          <Link to="/login" className="text-[#0F172A] font-medium hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
