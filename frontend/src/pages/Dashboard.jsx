import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, Users, Sparkles, FileText, Zap, ArrowRight } from "lucide-react";
import { PageHeader, StatCard, Btn, EmptyState, Badge } from "@/components/ui-kit";
import { casesApi, clientsApi, usageApi, aiApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { user } = useAuthStore();
  const [cases, setCases] = useState([]);
  const [clients, setClients] = useState([]);
  const [usage, setUsage] = useState(null);
  const [aiLogs, setAiLogs] = useState([]);
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const [c, cl, u, ai] = await Promise.all([
          casesApi.list(), clientsApi.list(), usageApi.current(), aiApi.logs(),
        ]);
        setCases(c.data); setClients(cl.data); setUsage(u.data); setAiLogs(ai.data);
      } catch {}
    })();
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow={`Welcome, ${user?.display_name?.split(" ")[0] || "counsel"}`}
        title="Your legal workspace"
        subtitle="AI-powered dictation, case knowledge, and drafting — one place to run your practice."
        actions={
          <>
            <Btn variant="outline" onClick={() => nav("/cases")} data-testid="dash-view-cases">
              <FolderKanban className="h-4 w-4" /> View cases
            </Btn>
            <Btn onClick={() => nav("/dictation")} data-testid="dash-new-dictation">
              <Sparkles className="h-4 w-4" /> New dictation
            </Btn>
          </>
        }
        testId="dash-header"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Cases" value={cases.length} icon={FolderKanban} hint={`Plan cap: ${planCap(user)}`} testId="stat-cases" />
        <StatCard label="Clients" value={clients.length} icon={Users} hint="Your firm's clients" testId="stat-clients" />
        <StatCard label="AI credits" value={(user?.ai_credits_balance ?? 0).toLocaleString("en-IN")} icon={Zap}
          hint={`${(usage?.ai_credits_used ?? 0).toLocaleString("en-IN")} used this month`} testId="stat-credits" />
        <StatCard label="Transcription" value={`${Math.round((usage?.transcription_minutes ?? 0))} min`} icon={FileText}
          hint="Recorded this month" testId="stat-transcription" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
          <div className="px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937] flex items-center justify-between">
            <div>
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Recent cases</h3>
              <p className="text-xs text-[#71717A] dark:text-[#64748B]">Your most recently updated matters</p>
            </div>
            <Btn variant="ghost" onClick={() => nav("/cases")} data-testid="dash-see-all-cases">
              See all <ArrowRight className="h-4 w-4" />
            </Btn>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {cases.slice(0, 5).map((c) => (
              <button
                key={c.id || c._id}
                data-testid={`dash-case-row-${c.id || c._id}`}
                onClick={() => nav(`/cases/${c.id || c._id}`)}
                className="w-full text-left flex items-center justify-between px-6 py-4 hover:bg-[#FAFAFA] dark:hover:bg-[#0F172A] dark:bg-[#111827] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">{c.title}</div>
                  <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5 truncate">
                    {c.case_number || "No case number"} · {c.court || "—"}
                  </div>
                </div>
                <Badge tone={c.status === "active" ? "success" : c.status === "closed" ? "neutral" : "warn"}>
                  {c.status}
                </Badge>
              </button>
            ))}
            {cases.length === 0 && (
              <div className="p-6">
                <EmptyState
                  icon={FolderKanban}
                  title="No cases yet"
                  description="Create your first case to start organising dictations, documents, and AI drafts."
                  action={<Btn onClick={() => nav("/cases")} data-testid="dash-empty-cases-cta">Create case</Btn>}
                  testId="dash-empty-cases"
                />
              </div>
            )}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
          <div className="px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937]">
            <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Recent AI actions</h3>
            <p className="text-xs text-[#71717A] dark:text-[#64748B]">Latest skill invocations</p>
          </div>
          <div className="divide-y divide-[#F4F4F5]">
            {aiLogs.slice(0, 8).map((l) => (
              <div key={l.id} className="px-6 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]">{l.skill_key}</span>
                  <Badge tone={l.success ? "success" : "danger"}>
                    {l.credits_charged}c · {l.latency_ms}ms
                  </Badge>
                </div>
                <div className="text-[11px] text-[#71717A] dark:text-[#64748B] mt-1">
                  {new Date(l.created_at).toLocaleString()}
                </div>
              </div>
            ))}
            {aiLogs.length === 0 && (
              <div className="p-6 text-sm text-[#71717A] dark:text-[#64748B]">No AI activity yet.</div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function planCap(user) {
  const c = { free: 5, starter: 10, professional: "∞", law_firm: "∞", enterprise: "∞" }[user?.plan_key || "free"];
  return `${c} cases`;
}
