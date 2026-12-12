import { useEffect, useRef } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { storeKey } from "@/lib/competitorStoreKey";

// Real interactive map of MK's own stores + competitor stores (from
// mk-backend's GET /admin/market and /products/{id}/market). No paid maps
// API key exists anywhere in this app's config, so this uses Leaflet +
// OpenStreetMap tiles (free, no key needed) rather than Google Maps.
//
// Must be loaded via next/dynamic({ssr:false}) wherever it's used - Leaflet
// touches `window` at module scope, which breaks Next.js SSR. This file
// deliberately contains ONLY the Leaflet-dependent map (default export) -
// the accessible table equivalent lives in the separate
// components/CompetitorStoreTable.js, which has no Leaflet dependency and
// is imported normally (not dynamically). Keeping them in one file with
// two exports was tried first and breaks SSR: importing the table export
// normally still forces webpack to evaluate this whole module - including
// `import L from "leaflet"` - into the server bundle, hitting the same
// `window is not defined` error the dynamic import was supposed to avoid.
//
// Colored dot markers (via L.divIcon) instead of Leaflet's default marker
// images, which don't resolve correctly through webpack without extra
// config - this sidesteps that entirely and lets each source have a
// distinct, legible color.
const MK_COLOR = "#0F9B8E"; // var(--teal)
const AGCO_COLOR = "#C97A2B";
const BBFYB_COLOR = "#7C6FC9";

function dotIcon(color) {
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,0.25)"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

const ICONS = { mk: dotIcon(MK_COLOR), agco: dotIcon(AGCO_COLOR), bestbangforyourbud: dotIcon(BBFYB_COLOR) };

function withCoords(stores, kind) {
  return stores.filter((s) => s.latitude != null && s.longitude != null).map((s) => ({ ...s, _kind: kind }));
}

// Imperative pan-to-marker + open-popup on selection - react-leaflet has no
// declarative "selected marker" prop, so this reaches into the underlying
// Leaflet map/marker instances via useMap()/refs instead. A no-op when
// `selectedKey` doesn't match any *plotted* point (see CompetitorStoreTable's
// note on rows with no coordinates - most bestbangforyourbud.com listings -
// which can never have a marker to fly to).
function FlyToSelected({ selectedKey, points, markerRefs }) {
  const map = useMap();
  useEffect(() => {
    if (!selectedKey) return;
    const target = points.find((p) => storeKey(p) === selectedKey);
    if (!target) return;
    map.flyTo([Number(target.latitude), Number(target.longitude)], Math.max(map.getZoom(), 13), { duration: 0.5 });
    markerRefs.current[selectedKey]?.openPopup();
  }, [selectedKey, points, map, markerRefs]);
  return null;
}

export default function CompetitorMap({ mkStores = [], competitorStores = [], height = 420, selectedKey = null }) {
  const points = [
    ...withCoords(mkStores, "mk"),
    ...competitorStores.filter((s) => s.latitude != null && s.longitude != null).map((s) => ({ ...s, _kind: s.source })),
  ];
  const markerRefs = useRef({});

  if (points.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "var(--muted-gray)", fontSize: 13 }}>
        No store locations with coordinates to plot.
      </div>
    );
  }

  const center = [Number(points[0].latitude), Number(points[0].longitude)];

  return (
    // `isolation: isolate` traps Leaflet's internal z-index stack (its own
    // CSS puts zoom controls/attribution at z-index 1000, tile/marker
    // panes at 200-700) inside this element - without it, those values
    // compare directly against the rest of the page's stacking contexts
    // and can render on top of anything with a lower z-index, including a
    // Sheet/dropdown overlay (shadcn's Sheet uses z-50 - see
    // components/ui/sheet.jsx). This scopes them so the whole map can
    // never visually escape past wherever it sits in normal DOM order.
    <div style={{ height, borderRadius: 12, overflow: "hidden", isolation: "isolate" }}>
      <MapContainer center={center} zoom={9} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FlyToSelected selectedKey={selectedKey} points={points} markerRefs={markerRefs} />
        {points.map((s, i) => (
          <Marker
            key={`${s._kind}-${s.id ?? s.name}-${i}`}
            ref={(el) => {
              if (el) markerRefs.current[storeKey(s)] = el;
            }}
            position={[Number(s.latitude), Number(s.longitude)]}
            icon={ICONS[s._kind] || ICONS.agco}
          >
            <Popup>
              <strong>{s.name}</strong>
              <br />
              {s.address}
              {s._kind !== "mk" && (
                <>
                  <br />
                  Source: {s._kind === "agco" ? "AGCO registry" : "bestbangforyourbud.com"}
                </>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
