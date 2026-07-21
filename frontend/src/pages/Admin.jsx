import { useEffect, useState } from "react";
import { adminApi } from "@/lib/api";
import { PageHeader, StatCard } from "@/components/ui-kit";
import { Users, DollarSign, TrendingUp, Sparkles, FolderKanban, FileText, Database, Zap } from "lucide-react";

export default function Admin() {
  const [m, setM] = useState(null);
  useEffect(() => { adminApi.analytics().then((r) => setM(r.data)).catch(() => {}); }, []);

  return (
    <div>
      <PageHeader eyebrow="Admin only" title="SaaS analytics"
        subtitle="MRR, plan distribution, top skills, and platform usage — for administrators only."
        testId="admin-header" />
      {!m ? (
        <div className="text-sm text-[#71717A] dark:text-[#64748B]">Loading analytics…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="MRR (₹)" value={m.mrr_inr.toLocaleString("en-IN")} icon={DollarSign} testId="admin-mrr" />
            <StatCard label="ARR (₹)" value={m.arr_inr.toLocaleString("en-IN")} icon={TrendingUp} testId="admin-arr" />
            <StatCard label="Total users" value={m.total_users} icon={Users} testId="admin-users" />
            <StatCard label="Active subs" value={m.active_subscriptions} icon={Sparkles} testId="admin-subs" />
            <StatCard label="Cases" value={m.total_cases} icon={FolderKanban} testId="admin-cases" />
            <StatCard label="Documents" value={m.total_documents} icon={FileText} testId="admin-documents" />
            <StatCard label="KB chunks" value={m.total_chunks} icon={Database} testId="admin-chunks" />
            <StatCard label="Credits used (mo)" value={m.credits_consumed_this_month.toLocaleString("en-IN")} icon={Zap} testId="admin-credits" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm p-5">
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Plan distribution</h3>
              <div className="mt-4 space-y-2">
                {Object.entries(m.plan_distribution || {}).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between text-sm">
                    <span className="capitalize text-[#3F3F46] dark:text-[#CBD5E1]">{k}</span>
                    <span className="tabular-nums font-medium text-[#0F172A] dark:text-[#E2E8F0]">{v}</span>
                  </div>
                ))}
                {Object.keys(m.plan_distribution || {}).length === 0 && (
                  <div className="text-sm text-[#71717A] dark:text-[#64748B]">No subscriptions yet.</div>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm p-5">
              <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">Top AI skills</h3>
              <div className="mt-4 space-y-2">
                {(m.top_skills || []).map((s) => (
                  <div key={s._id} className="flex items-center justify-between text-sm">
                    <span className="text-[#3F3F46] dark:text-[#CBD5E1]">{s._id}</span>
                    <span className="tabular-nums text-[#71717A] dark:text-[#64748B]">{s.count} runs · {s.credits}c</span>
                  </div>
                ))}
                {(m.top_skills || []).length === 0 && <div className="text-sm text-[#71717A] dark:text-[#64748B]">No AI activity yet.</div>}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
