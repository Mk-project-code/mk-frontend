import { useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RANGE_OPTIONS, formatRangeLabel } from "@/lib/dateRanges";

// Shared range control for every admin report (Executive, Reports,
// Analytics, and anything added after them) - one dropdown of named ranges
// plus a Custom Date sub-panel with real start/end inputs, replacing the
// 3 near-duplicate hardcoded pill rows those pages used to have. Keys and
// order come from lib/dateRanges.js, which mirrors mk-backend's
// app/date_ranges.py RANGE_OPTIONS - see that file for what each range key
// resolves to server-side.
export default function DateRangePicker({ value, customStart, customEnd, onChange, extraOptions = [] }) {
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [draftStart, setDraftStart] = useState(customStart || "");
  const [draftEnd, setDraftEnd] = useState(customEnd || "");
  const options = extraOptions.length ? [...extraOptions, ...RANGE_OPTIONS] : RANGE_OPTIONS;
  const triggerLabel = extraOptions.find((o) => o.key === value)?.label ?? formatRangeLabel(value, customStart, customEnd);

  function handleOpenChange(nextOpen) {
    setOpen(nextOpen);
    if (nextOpen) {
      setShowCustom(value === "custom");
      setDraftStart(customStart || "");
      setDraftEnd(customEnd || "");
    }
  }

  function pick(key) {
    if (key === "custom") {
      setShowCustom(true);
      return;
    }
    onChange(key, null, null);
    setOpen(false);
  }

  function applyCustom(e) {
    e.preventDefault();
    if (!draftStart || !draftEnd) return;
    onChange("custom", draftStart, draftEnd);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          border: "1px solid var(--light-gray)",
          background: "#fff",
          borderRadius: "var(--radius-sm)",
          padding: "7px 12px",
          fontSize: 13,
          fontWeight: 600,
          color: "var(--charcoal)",
          cursor: "pointer",
        }}
      >
        <Calendar size={14} strokeWidth={2.25} color="var(--muted-gray)" />
        {triggerLabel}
        <ChevronDown size={13} strokeWidth={2.25} color="var(--muted-gray)" />
      </PopoverTrigger>
      <PopoverContent align="end" style={{ width: 240, padding: 6, maxHeight: 380, overflowY: showCustom ? "visible" : "auto" }}>
        {!showCustom ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {options.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => pick(opt.key)}
                style={{
                  textAlign: "left",
                  padding: "7px 10px",
                  borderRadius: 6,
                  border: "none",
                  background: value === opt.key ? "var(--teal-tint)" : "transparent",
                  color: value === opt.key ? "var(--teal-700)" : "var(--charcoal)",
                  fontWeight: value === opt.key ? 700 : 500,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={applyCustom} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 4 }}>
            <button
              type="button"
              onClick={() => setShowCustom(false)}
              style={{ alignSelf: "flex-start", background: "none", border: "none", color: "var(--teal-700)", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
            >
              ← All ranges
            </button>
            <div>
              <label className="field-label" htmlFor="range-picker-start">
                From
              </label>
              <input
                id="range-picker-start"
                type="date"
                className="input"
                value={draftStart}
                max={draftEnd || undefined}
                onChange={(e) => setDraftStart(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="range-picker-end">
                To
              </label>
              <input
                id="range-picker-end"
                type="date"
                className="input"
                value={draftEnd}
                min={draftStart || undefined}
                onChange={(e) => setDraftEnd(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" style={{ fontSize: 13 }}>
              Apply
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
