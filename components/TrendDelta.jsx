import { ArrowUp, ArrowDown, Minus } from "lucide-react";

// Small "vs. previous period" indicator for a KPI tile - both
// /admin/executive and /admin/analytics have a range selector implying
// "compare periods" as the mental model, but neither ever rendered an
// actual comparison, just the current period's number in isolation.
// current/previous are the same metric for two equal-length windows;
// renders nothing if there's nothing meaningful to compare (both zero).
export default function TrendDelta({ current, previous }) {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;

  if (cur === 0 && prev === 0) return null;

  if (prev === 0) {
    // No prior-period baseline to compare against - "+∞%" would be
    // technically correct but meaningless to a reader.
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11.5, fontWeight: 700, color: "var(--teal-700)" }}>
        <ArrowUp size={11} strokeWidth={3} />
        New
      </span>
    );
  }

  const pct = ((cur - prev) / prev) * 100;
  const flat = Math.abs(pct) < 0.5;
  const up = pct > 0;
  const Icon = flat ? Minus : up ? ArrowUp : ArrowDown;
  const color = flat ? "var(--dark-gray)" : up ? "var(--teal-700)" : "var(--red)";

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11.5, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>
      <Icon size={11} strokeWidth={3} />
      {flat ? "Flat" : `${up ? "+" : ""}${pct.toFixed(0)}%`} vs. previous period
    </span>
  );
}
