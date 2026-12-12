import { storeKey } from "@/lib/competitorStoreKey";

// Accessible list/table equivalent of components/CompetitorMap.js, always
// rendered alongside the map (per the design doc's "map must have a
// keyboard-navigable list/table alternative" rule) - includes rows with no
// coordinates too (mostly bestbangforyourbud.com stores, which don't
// expose lat/long), which the map itself can't plot.
//
// Deliberately a separate file/component from CompetitorMap.js, which has
// a hard Leaflet dependency requiring next/dynamic({ssr:false}) - this
// file has no such dependency and is imported normally. See
// CompetitorMap.js's comment for why combining them in one file broke SSR.
//
// Row clicks (`onSelectStore`) only fire for rows that actually have
// coordinates - a "Location unknown" row has nothing for the map to point
// to, so it stays a plain, non-interactive row instead of a button that
// silently does nothing when pressed.
export default function CompetitorStoreTable({ mkStores = [], competitorStores = [], selectedKey = null, onSelectStore }) {
  // Rows with a real location sort first (stable sort keeps whatever order
  // each group already arrived in, e.g. price order from the caller) -
  // otherwise, on a product with many offers, every clickable row can end
  // up buried past dozens of "Location unknown" ones (most competitor
  // listings come from a source with no lat/long at all - see the comment
  // above), making the click-to-select feature effectively undiscoverable.
  const rows = [
    ...mkStores.map((s) => ({ ...s, _kind: "mk", _sourceLabel: "MontKailash" })),
    ...competitorStores.map((s) => ({
      ...s,
      _sourceLabel: s.source === "agco" ? "AGCO registry" : "bestbangforyourbud.com",
    })),
  ].sort((a, b) => {
    const aHasLocation = a.latitude != null && a.longitude != null;
    const bHasLocation = b.latitude != null && b.longitude != null;
    return aHasLocation === bHasLocation ? 0 : aHasLocation ? -1 : 1;
  });

  return (
    <div className="table-wrap table-wrap-scroll">
      <table className="mk-table">
        <caption className="sr-only">Store locations shown on the map above</caption>
        <thead>
          <tr>
            <th>Store</th>
            <th>Address</th>
            <th>Source</th>
            <th>Location</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s, i) => {
            const hasLocation = s.latitude != null && s.longitude != null;
            const key = storeKey(s);
            const selectable = hasLocation && typeof onSelectStore === "function";
            return (
              <tr
                key={`${s._kind || s.source}-${s.id ?? s.name}-${i}`}
                onClick={selectable ? () => onSelectStore(key) : undefined}
                tabIndex={selectable ? 0 : undefined}
                role={selectable ? "button" : undefined}
                aria-label={selectable ? `Show ${s.name} on the map` : undefined}
                onKeyDown={
                  selectable
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectStore(key);
                        }
                      }
                    : undefined
                }
                style={{
                  cursor: selectable ? "pointer" : "default",
                  background: selectable && key === selectedKey ? "var(--teal-tint)" : undefined,
                }}
              >
                <td style={{ fontWeight: 700 }}>{s.name}</td>
                <td style={{ color: "var(--dark-gray)" }}>{s.address || "—"}</td>
                <td>{s._sourceLabel}</td>
                <td style={{ color: "var(--muted-gray)" }}>{hasLocation ? "On map" : "Location unknown"}</td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} style={{ color: "var(--muted-gray)" }}>
                No stores to show.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
