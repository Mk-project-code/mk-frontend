import { useEffect, useRef } from "react";

// Two-thumb range slider built from two overlaid native <input type="range">
// elements rather than a custom drag implementation - each input keeps its
// own keyboard support (arrow keys, tab stop, screen-reader announcement)
// for free. The trick that makes two overlapping range inputs usable
// together: both are pointer-events:none over their full track, with only
// the ::-webkit-slider-thumb/::-moz-range-thumb re-enabled (see
// globals.css's .dual-range rules) - so a click only ever lands on a thumb
// handle, never on empty track "through" to the wrong input. A filled div
// behind both draws the highlighted selected span.
export default function DualRangeSlider({ min, max, valueLow, valueHigh, onChange, onCommit }) {
  const range = max - min || 1;
  const lowPct = ((valueLow - min) / range) * 100;
  const highPct = ((valueHigh - min) / range) * 100;

  // onCommit triggers a real navigation (getServerSideProps round trip),
  // so firing it straight from onKeyUp/onMouseUp - once per event - is
  // fine for a single mouse drag-then-release, but arrow-key repeat fires
  // one keyup per tap: holding/tapping the key several times in quick
  // succession used to launch that many overlapping navigations, and
  // being async, they could resolve out of order and leave the URL on a
  // stale intermediate value instead of the final one. Debouncing to the
  // last event in a short burst - reading the latest values via a ref
  // rather than the closure the event handler captured, for the same
  // reason - collapses a burst into exactly one commit of the true final
  // state, while staying imperceptible after a single, real release.
  const latestValues = useRef([valueLow, valueHigh]);
  latestValues.current = [valueLow, valueHigh];
  const commitTimer = useRef(null);

  useEffect(() => {
    return () => {
      if (commitTimer.current) clearTimeout(commitTimer.current);
    };
  }, []);

  function scheduleCommit() {
    if (commitTimer.current) clearTimeout(commitTimer.current);
    commitTimer.current = setTimeout(() => {
      commitTimer.current = null;
      onCommit?.(...latestValues.current);
    }, 200);
  }

  return (
    <div className="dual-range">
      <div className="dual-range-track" />
      <div className="dual-range-fill" style={{ left: `${lowPct}%`, right: `${100 - highPct}%` }} />
      <input
        type="range"
        aria-label="Minimum THC percent"
        min={min}
        max={max}
        value={valueLow}
        onChange={(e) => onChange(Math.min(Number(e.target.value), valueHigh), valueHigh)}
        onMouseUp={scheduleCommit}
        onTouchEnd={scheduleCommit}
        onKeyUp={scheduleCommit}
        style={{ zIndex: valueLow >= max - 1 ? 5 : 3 }}
      />
      <input
        type="range"
        aria-label="Maximum THC percent"
        min={min}
        max={max}
        value={valueHigh}
        onChange={(e) => onChange(valueLow, Math.max(Number(e.target.value), valueLow))}
        onMouseUp={scheduleCommit}
        onTouchEnd={scheduleCommit}
        onKeyUp={scheduleCommit}
        style={{ zIndex: 4 }}
      />
    </div>
  );
}
