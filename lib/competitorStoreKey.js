// Shared store identity between components/CompetitorMap.js and
// components/CompetitorStoreTable.js - a table row click needs to tell the
// map which marker to fly to, and both need to agree on what counts as
// "the same store" without depending on array order/index. Deliberately
// its own file with zero dependencies (not exported from CompetitorMap.js
// itself) - that file has a hard Leaflet import at module scope, and
// CompetitorStoreTable.js is imported normally (not dynamically); pulling
// anything from CompetitorMap.js into it would drag Leaflet into the
// server bundle and break SSR (see CompetitorMap.js's own comment on
// exactly this failure mode).
export function storeKey(s) {
  return String(s.id ?? s.name);
}
