// Mirrors mk-backend/app/date_ranges.py's RANGE_OPTIONS exactly (key order
// and label text) - that module is this list's source of truth, since the
// backend rejects any `range` value outside it. Keep the two in sync by
// hand; there's no shared module across the Python/JS boundary.
export const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last_7d", label: "Last 7 Days" },
  { key: "last_7d_excl_today", label: "Last 7 Days (excluding today)" },
  { key: "last_14d", label: "Last 14 Days" },
  { key: "last_21d", label: "Last 21 Days" },
  { key: "last_30d", label: "Last 30 Days" },
  { key: "last_90d", label: "Last 90 Days" },
  { key: "last_week", label: "Last Week" },
  { key: "last_month", label: "Last Month" },
  { key: "last_quarter", label: "Last Quarter" },
  { key: "last_365d", label: "Last 365 Days" },
  { key: "week_to_date", label: "Week to Date" },
  { key: "month_to_date", label: "Month to Date" },
  { key: "quarter_to_date", label: "Quarter to Date" },
  { key: "year_to_date", label: "Year to Date" },
  { key: "custom", label: "Custom Date" },
];

export const RANGE_LABELS = Object.fromEntries(RANGE_OPTIONS.map((r) => [r.key, r.label]));

export function formatRangeLabel(key, customStart, customEnd) {
  if (key === "custom") {
    return customStart && customEnd ? `${customStart} – ${customEnd}` : "Custom Date";
  }
  return RANGE_LABELS[key] || key;
}
