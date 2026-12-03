import CountUp from "@/components/react-bits/CountUp";

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
      <p className="text-xs text-text-dim">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-text">
        {typeof value === "number" ? <CountUp to={value} duration={1} trigger="load" /> : value}
      </p>
      {hint && <p className="mt-1 text-xs text-text-dim">{hint}</p>}
    </div>
  );
}
