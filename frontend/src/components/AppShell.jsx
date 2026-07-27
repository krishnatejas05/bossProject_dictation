// AppShell: sidebar navigation + top header + main content area.
import { useState } from "react";
import { NavLink, useNavigate, Outlet } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Scale, LayoutDashboard, FolderKanban, Users, Sparkles, CreditCard,
  ShieldCheck, LineChart, LogOut, Menu, X, ChevronDown, Zap, BookOpen,
} from "lucide-react";
import { useAuthStore } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { INDIA_CODE_LINK } from "@/constants/indiaCode";
import { toast } from "sonner";
import ThemeToggle from "@/components/ThemeToggle";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testId: "nav-dashboard" },
  { to: "/workspaces", label: "Workspaces", icon: FolderKanban, testId: "nav-workspaces" },
  { to: "/subscription", label: "Subscription", icon: CreditCard, testId: "nav-subscription" },
  { to: "/audit", label: "Audit Log", icon: ShieldCheck, testId: "nav-audit" },
  { ...INDIA_CODE_LINK, icon: BookOpen },
];

export default function AppShell() {
  const { user, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();

  const doLogout = async () => {
    try { await authApi.logout(); } catch {}
    logout();
    toast.success("Signed out");
    nav("/login");
  };

  const nav_items = [...NAV];
  if (user?.role === "admin") {
    nav_items.push({ to: "/admin", label: "Admin", icon: LineChart, testId: "nav-admin" });
  }

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] dark:bg-[#0B0F14] text-[#18181B] dark:text-[#F1F5F9]">
      {/* Sidebar */}
      <aside
        data-testid="app-sidebar"
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 border-r border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] flex flex-col transform ${
          open ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 transition-transform duration-200`}
      >
        <div className="h-16 flex items-center gap-3 px-5 border-b border-[#E4E4E7] dark:border-[#1F2937]">
          <div className="h-9 w-9 rounded-md bg-[#0F172A] text-white grid place-items-center">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <div className="font-serif-heading text-[15px] font-bold tracking-tight text-[#0F172A] dark:text-[#E2E8F0] leading-none">
              Dictly Legal
            </div>
            <div className="text-[10px] text-[#71717A] dark:text-[#64748B] mt-1 uppercase tracking-[0.2em]">
              AI Legal OS
            </div>
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {nav_items.map((n) => n.href ? (
            <a
              key={n.href}
              href={n.href}
              target={n.target}
              rel={n.rel}
              data-testid={n.testId}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] dark:bg-[#1F2937] dark:text-[#CBD5E1] dark:hover:bg-[#1F2937]"
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </a>
          ) : (
            <NavLink
              key={n.to}
              to={n.to}
              data-testid={n.testId}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#0F172A] text-white"
                    : "text-[#3F3F46] dark:text-[#CBD5E1] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]"
                }`
              }
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[#E4E4E7] dark:border-[#1F2937] p-3">
          <div className="rounded-md bg-[#F8F9FA] dark:bg-[#0B0F14] border border-[#E4E4E7] dark:border-[#1F2937] p-3">
            <div className="flex items-center gap-2 text-xs text-[#52525B] dark:text-[#94A3B8]">
              <Zap className="h-3.5 w-3.5 text-[#0F172A] dark:text-[#E2E8F0]" />
              <span className="uppercase tracking-[0.18em] font-medium">AI Credits</span>
            </div>
            <div
              data-testid="sidebar-credits"
              className="mt-1 font-serif-heading text-2xl font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums"
            >
              {(user?.ai_credits_balance ?? 0).toLocaleString("en-IN")}
            </div>
            <div className="mt-1 text-[11px] text-[#71717A] dark:text-[#64748B]">
              on <span className="uppercase tracking-wider">{user?.plan_key || "free"}</span> plan
            </div>
          </div>
        </div>
      </aside>

      {/* Backdrop mobile */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827]/90 backdrop-blur sticky top-0 z-20">
          <div className="h-full px-6 flex items-center justify-between">
            <button
              onClick={() => setOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 text-[#0F172A] dark:text-[#E2E8F0]"
              data-testid="sidebar-open-btn"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="ml-auto flex items-center gap-3">
              <ThemeToggle />
              <div className="hidden sm:flex flex-col items-end mr-2">
                <span className="text-[11px] text-[#71717A] dark:text-[#64748B] uppercase tracking-[0.18em]">
                  {user?.role}
                </span>
                <span className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]">
                  {user?.display_name}
                </span>
              </div>
              <button
                data-testid="logout-btn"
                onClick={doLogout}
                className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] px-3 py-1.5 text-sm text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937] transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={window.location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto px-6 py-8"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
