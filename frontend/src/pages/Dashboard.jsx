import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, Sparkles, FileText, Zap, ArrowRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard, Btn, EmptyState, Badge } from "@/components/ui-kit";
import { casesApi, usageApi, aiApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { user } = useAuthStore();
  const [workspaces, setWorkspaces] = useState([]);
  const [usage, setUsage] = useState(null);
  const [aiLogs, setAiLogs] = useState([]);
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const [w, u, ai] = await Promise.all([
          casesApi.list(), usageApi.current(), aiApi.logs(),
        ]);
        setWorkspaces(w.data); setUsage(u.data); setAiLogs(ai.data);
      } catch {}
    })();
  }, []);

  const quickCreate = async () => {
    try {
      const { data } = await casesApi.create({
        title: `Draft — ${new Date().toLocaleDateString()}`,
      });
      nav(`/workspaces/${data.id || data._id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not create workspace");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Welcome, ${user?.display_name?.split(" ")[0] || "counsel"}`}
        title="Your legal workspace"
        subtitle="Dictate, upload reference files, and let AI ground its suggestions in your evidence. One workspace per matter — as simple as a folder."
        actions={
          <>
            <Btn variant="outline" onClick={() => nav("/workspaces")} data-testid="dash-view-workspaces">
              <FolderKanban className="h-4 w-4" /> All workspaces
            </Btn>
            <Btn onClick={quickCreate} data-testid="dash-quick-start">
              <Sparkles className="h-4 w-4" /> Start dictating
            </Btn>
          </>
        }
        testId="dash-header"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Workspaces" value={workspaces.length} icon={FolderKanban}
          hint={`Plan cap: ${planCap(user)}`} testId="stat-workspaces" />
        <StatCard label="Reference files" value={usage?.documents_uploaded ?? 0} icon={FileText}
          hint="Uploaded this month" testId="stat-references" />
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
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Recent workspaces</h3>
              <p className="text-xs text-[#71717A] dark:text-[#64748B]">Jump back in where you left off</p>
            </div>
            <Btn variant="ghost" onClick={() => nav("/workspaces")} data-testid="dash-see-all-workspaces">
              See all <ArrowRight className="h-4 w-4" />
            </Btn>
          </div>
          <div className="divide-y divide-[#F4F4F5] dark:divide-[#1F2937]">
            {workspaces.slice(0, 6).map((w) => (
              <button
                key={w.id || w._id}
                data-testid={`dash-workspace-row-${w.id || w._id}`}
                onClick={() => nav(`/workspaces/${w.id || w._id}`)}
                className="w-full text-left flex items-center justify-between px-6 py-4 hover:bg-[#FAFAFA] dark:hover:bg-[#0F172A] transition-colors"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-md bg-[#F4F4F5] dark:bg-[#1F2937] grid place-items-center flex-shrink-0">
                    <FolderKanban className="h-4 w-4 text-[#0F172A] dark:text-[#E2E8F0]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-[#0F172A] dark:text-[#E2E8F0] truncate">{w.title}</div>
                    <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">
                      Updated {new Date(w.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#A1A1AA] dark:text-[#475569]" />
              </button>
            ))}
            {workspaces.length === 0 && (
              <div className="p-6">
                <EmptyState
                  icon={FolderKanban}
                  title="No workspaces yet"
                  description="A workspace holds your dictation and reference files. The AI reads those files so it grounds suggestions in your evidence."
                  action={
                    <Btn onClick={quickCreate} data-testid="dash-empty-workspaces-cta">
                      <Plus className="h-4 w-4" /> Create your first workspace
                    </Btn>
                  }
                  testId="dash-empty-workspaces"
                />
              </div>
            )}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm">
          <div className="px-6 py-4 border-b border-[#E4E4E7] dark:border-[#1F2937]">
            <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Recent AI actions</h3>
            <p className="text-xs text-[#71717A] dark:text-[#64748B]">Skills you ran across your workspaces</p>
          </div>
          <div className="divide-y divide-[#F4F4F5] dark:divide-[#1F2937]">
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
  return `${c} workspaces`;
}
