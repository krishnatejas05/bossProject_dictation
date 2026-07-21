import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { auditApi } from "@/lib/api";
import { PageHeader, EmptyState, Badge } from "@/components/ui-kit";

const TONES = { "user.login": "success", "user.logout": "neutral", "case.delete": "danger",
  "document.delete": "danger", "case.create": "accent", "document.upload": "accent" };

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  useEffect(() => { auditApi.logs({ limit: 200 }).then((r) => setLogs(r.data)).catch(() => {}); }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Compliance"
        title="Audit trail"
        subtitle="Every meaningful action is logged with request IDs — never content, never secrets."
        testId="audit-header"
      />
      {logs.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit events yet"
          description="Actions like login, case creation, document upload appear here." testId="audit-empty" />
      ) : (
        <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
          <div className="grid grid-cols-[auto_1fr_auto] text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B] px-5 py-3 border-b border-[#E4E4E7] dark:border-[#1F2937]">
            <span>Action</span><span className="ml-4">Entity</span><span>Time</span>
          </div>
          {logs.map((l) => (
            <div key={l.id} data-testid={`audit-row-${l.id}`}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]">
              <Badge tone={TONES[l.action] || "neutral"}>{l.action}</Badge>
              <div className="min-w-0">
                <div className="text-sm text-[#0F172A] dark:text-[#E2E8F0] truncate">{l.entity_type} / {l.entity_id || "—"}</div>
                <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">req {l.request_id || "—"} · ip {l.ip_address || "—"}</div>
              </div>
              <div className="text-xs text-[#71717A] dark:text-[#64748B]">{new Date(l.timestamp).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
