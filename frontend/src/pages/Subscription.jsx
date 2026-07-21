import { useEffect, useState } from "react";
import { Check, Loader2, CreditCard, Zap, Star } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { subsApi, usageApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";
import { PageHeader, Btn, Badge } from "@/components/ui-kit";

export default function Subscription() {
  const { user, setUser } = useAuthStore();
  const [plans, setPlans] = useState([]);
  const [me, setMe] = useState(null);
  const [usage, setUsage] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [busy, setBusy] = useState(null);

  const load = async () => {
    const [p, s, u, inv] = await Promise.all([
      subsApi.plans(), subsApi.me(), usageApi.current(), usageApi.invoices(),
    ]);
    setPlans(p.data); setMe(s.data); setUsage(u.data); setInvoices(inv.data);
  };
  useEffect(() => { load().catch(() => {}); }, []);

  const change = async (plan_key) => {
    setBusy(plan_key);
    try {
      await subsApi.checkout(plan_key, billingCycle);
      toast.success(`Switched to ${plan_key} plan (mocked)`);
      const p = plans.find((x) => x.plan_key === plan_key);
      if (p) setUser({ ...user, plan_key, ai_credits_balance: p.ai_credits });
      load();
    } catch (e) { toast.error(e?.response?.data?.detail || "Change plan failed"); }
    finally { setBusy(null); }
  };

  const cancel = async () => {
    if (!confirm("Cancel subscription at period end?")) return;
    try { await subsApi.cancel(); toast.success("Subscription cancelled"); load(); }
    catch { toast.error("Cancel failed"); }
  };

  const currentPlan = me?.subscription?.plan_key || user?.plan_key || "free";

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Subscription & plans"
        subtitle="Every plan bundles cases, storage, transcription and AI credits. Legal skills unlock at higher tiers."
        testId="sub-header"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B]">Current plan</div>
          <div className="mt-2 font-serif-heading text-2xl font-bold text-[#0F172A] dark:text-[#E2E8F0] capitalize">
            {currentPlan}
          </div>
          <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1">
            Renews: {me?.subscription?.current_period_end ? new Date(me.subscription.current_period_end).toLocaleDateString() : "—"}
          </div>
          {currentPlan !== "free" && (
            <button onClick={cancel} className="mt-3 text-xs text-[#DC2626] hover:underline" data-testid="cancel-sub-btn">
              Cancel at period end
            </button>
          )}
        </div>
        <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B]">AI credits</div>
          <div className="mt-2 font-serif-heading text-2xl font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">
            {(user?.ai_credits_balance ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1">{(usage?.ai_credits_used ?? 0).toLocaleString("en-IN")} used this month</div>
        </div>
        <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#71717A] dark:text-[#64748B]">Storage used</div>
          <div className="mt-2 font-serif-heading text-2xl font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">
            {((usage?.storage_consumed_bytes ?? 0) / (1024 * 1024)).toFixed(1)} MB
          </div>
          <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1">Across all cases</div>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <span className="text-sm text-[#52525B] dark:text-[#94A3B8]">Billing:</span>
        <button
          data-testid="cycle-monthly"
          onClick={() => setBillingCycle("monthly")}
          className={`text-xs px-3 py-1.5 rounded-md border ${billingCycle === "monthly" ? "bg-[#0F172A] text-white border-[#0F172A]" : "bg-white dark:bg-[#111827] border-[#E4E4E7] dark:border-[#1F2937] text-[#0F172A] dark:text-[#E2E8F0]"}`}
        >Monthly</button>
        <button
          data-testid="cycle-yearly"
          onClick={() => setBillingCycle("yearly")}
          className={`text-xs px-3 py-1.5 rounded-md border ${billingCycle === "yearly" ? "bg-[#0F172A] text-white border-[#0F172A]" : "bg-white dark:bg-[#111827] border-[#E4E4E7] dark:border-[#1F2937] text-[#0F172A] dark:text-[#E2E8F0]"}`}
        >Yearly (save ~17%)</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {plans.map((p) => {
          const price = billingCycle === "yearly" ? p.price_yearly_inr : p.price_monthly_inr;
          const isCurrent = currentPlan === p.plan_key;
          return (
            <motion.div
              key={p.plan_key}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              data-testid={`plan-${p.plan_key}`}
              className={`rounded-lg border ${p.is_popular ? "border-[#0F172A] ring-2 ring-[#0F172A]/10" : "border-[#E4E4E7] dark:border-[#1F2937]"} bg-white dark:bg-[#111827] shadow-sm p-5 flex flex-col`}
            >
              <div className="flex items-center justify-between">
                <div className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">{p.name}</div>
                {p.is_popular && <Badge tone="accent"><Star className="h-3 w-3 mr-1 inline" />Popular</Badge>}
              </div>
              <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-1 min-h-8">{p.tagline}</div>
              <div className="mt-4">
                <span className="font-serif-heading text-3xl font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  {p.plan_key === "enterprise" ? "Custom" : `₹${price.toLocaleString("en-IN")}`}
                </span>
                <span className="text-xs text-[#71717A] dark:text-[#64748B] ml-1">
                  {p.plan_key !== "enterprise" && (billingCycle === "yearly" ? "/year" : "/mo")}
                </span>
              </div>
              <div className="mt-4 space-y-1.5">
                {(p.features || []).slice(0, 8).map((f) => (
                  <div key={f} className="flex items-start gap-2 text-xs text-[#3F3F46] dark:text-[#CBD5E1]">
                    <Check className="h-3.5 w-3.5 text-[#16A34A] mt-0.5 flex-shrink-0" /> {f}
                  </div>
                ))}
              </div>
              <div className="mt-auto pt-5">
                {isCurrent ? (
                  <Btn variant="outline" className="w-full justify-center" disabled data-testid={`plan-${p.plan_key}-current`}>Current plan</Btn>
                ) : (
                  <Btn variant={p.is_popular ? "primary" : "outline"} className="w-full justify-center"
                    onClick={() => change(p.plan_key)} disabled={busy === p.plan_key}
                    data-testid={`plan-${p.plan_key}-select`}>
                    {busy === p.plan_key ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                    {p.plan_key === "enterprise" ? "Contact sales" : "Choose plan"}
                  </Btn>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8">
        <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0] mb-3">Billing history</h3>
        {invoices.length === 0 ? (
          <div className="text-sm text-[#71717A] dark:text-[#64748B]">No invoices yet. Free plan is on us.</div>
        ) : (
          <div className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-sm overflow-hidden">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-3 border-b last:border-b-0 border-[#F4F4F5] dark:border-[#1F2937]">
                <div>
                  <div className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]">{inv.number}</div>
                  <div className="text-xs text-[#71717A] dark:text-[#64748B] mt-0.5">{inv.plan_key} · {new Date(inv.created_at).toLocaleDateString()}</div>
                </div>
                <div className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">₹{(inv.amount_inr || 0).toLocaleString("en-IN")}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="mt-8 text-[11px] text-[#71717A] dark:text-[#64748B] italic">
        Billing is currently MOCKED in this iteration — plan changes update your workspace instantly for testing. Stripe integration
        is scaffolded and can be enabled without code changes to the frontend.
      </p>
    </div>
  );
}
