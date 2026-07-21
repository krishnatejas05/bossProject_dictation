// Small reusable primitives.
import { motion } from "framer-motion";

export function PageHeader({ eyebrow, title, subtitle, actions, testId }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8" data-testid={testId}>
      <div>
        {eyebrow && (
          <div className="text-[11px] uppercase tracking-[0.25em] text-[#71717A] dark:text-[#64748B] mb-2">
            {eyebrow}
          </div>
        )}
        <h1 className="font-serif-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#E2E8F0] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm text-[#52525B] dark:text-[#94A3B8] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, testId }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-5 shadow-sm hover:shadow-md transition-shadow"
      data-testid={testId}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
          {label}
        </span>
        {Icon && <Icon className="h-4 w-4 text-[#71717A] dark:text-[#64748B]" />}
      </div>
      <div className="mt-3 font-serif-heading text-3xl font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-[#71717A] dark:text-[#64748B]">{hint}</div>}
    </motion.div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, testId }) {
  return (
    <div
      data-testid={testId}
      className="border border-dashed border-[#E4E4E7] dark:border-[#1F2937] rounded-lg bg-white dark:bg-[#111827]/60 p-10 text-center"
    >
      {Icon && (
        <div className="mx-auto h-12 w-12 rounded-md bg-[#F4F4F5] dark:bg-[#1F2937] grid place-items-center mb-4">
          <Icon className="h-5 w-5 text-[#71717A] dark:text-[#64748B]" />
        </div>
      )}
      <h3 className="font-serif-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">{title}</h3>
      {description && (
        <p className="mt-2 text-sm text-[#52525B] dark:text-[#94A3B8] max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Btn({ children, variant = "primary", className = "", ...rest }) {
  const base =
    "inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F172A] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed";
  const styles = {
    primary:
      "bg-[#0F172A] text-white hover:bg-[#1E293B]",
    outline:
      "border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]",
    danger:
      "border border-[#DC2626]/30 bg-white dark:bg-[#111827] text-[#DC2626] hover:bg-[#FEF2F2]",
    ghost:
      "bg-transparent text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]",
  };
  return (
    <button {...rest} className={`${base} ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function Field({ label, children, hint }) {
  return (
    <div>
      <label className="text-xs uppercase tracking-[0.2em] font-medium text-[#52525B] dark:text-[#94A3B8]">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {hint && <p className="mt-1 text-xs text-[#71717A] dark:text-[#64748B]">{hint}</p>}
    </div>
  );
}

export function Input(props) {
  return (
    <input
      {...props}
      className={
        "w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A] focus:ring-offset-2 " +
        (props.className || "")
      }
    />
  );
}

export function TextArea(props) {
  return (
    <textarea
      {...props}
      className={
        "w-full rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#0F172A] focus:ring-offset-2 " +
        (props.className || "")
      }
    />
  );
}

export function Badge({ children, tone = "neutral" }) {
  const map = {
    neutral: "bg-[#F4F4F5] dark:bg-[#1F2937] text-[#3F3F46] dark:text-[#CBD5E1]",
    success: "bg-[#DCFCE7] text-[#166534]",
    warn: "bg-[#FEF3C7] text-[#78350F]",
    danger: "bg-[#FEE2E2] text-[#991B1B]",
    accent: "bg-[#0F172A] text-white",
  };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${map[tone]}`}>
      {children}
    </span>
  );
}
