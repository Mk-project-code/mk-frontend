import { useState } from "react";
import { MapPin, ChevronDown } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { getStoredLocation, setStoredLocation, RADIUS_OPTIONS_KM } from "@/lib/location";

// Displays the postal code entered in the age gate (see AgeGate.js's
// submitPostal) and lets it be set/changed from the landing page too, plus
// an adjustable search-distance radius (default 30 km - lib/location.js)
// that mk-backend's GET /products/{id}/market uses to limit "nearby"
// competitor offers to a real distance. `dark` renders light text for use
// on the navy hero background; the default is for light backgrounds.

export default function LocationControl({ initialLocation, dark = false }) {
  const [location, setLocation] = useState(initialLocation);
  const [postalInput, setPostalInput] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | error
  const [open, setOpen] = useState(false);

  async function submitPostal(e) {
    e.preventDefault();
    const postal = postalInput.trim();
    if (!postal) return;
    setStatus("loading");
    try {
      const res = await fetch(`/api/geocode?postal_code=${encodeURIComponent(postal)}`);
      if (!res.ok) throw new Error("geocode failed");
      const { postal_code, latitude, longitude, city, province } = await res.json();
      setStoredLocation({ postalCode: postal_code, lat: latitude, lng: longitude, city, province, radiusKm: location.radiusKm });
      setLocation(getStoredLocation());
      setStatus("idle");
      setPostalInput("");
    } catch {
      setStatus("error");
    }
  }

  function changeRadius(km) {
    setStoredLocation({ radiusKm: km });
    setLocation((prev) => ({ ...prev, radiusKm: km }));
  }

  const triggerColor = dark ? "#c3ece6" : "var(--dark-gray)";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          background: "transparent",
          border: "none",
          padding: 0,
          fontSize: 12.5,
          fontWeight: 600,
          color: triggerColor,
          cursor: "pointer",
        }}
      >
        <MapPin size={13} strokeWidth={2.5} />
        {location.postalCode ? (
          <span>
            Comparing prices near <strong>{location.postalCode}</strong>
            {location.city && location.province ? ` (${location.city}, ${location.province})` : ""} · within{" "}
            {location.radiusKm} km
          </span>
        ) : (
          <span>Set your postal code</span>
        )}
        <ChevronDown size={12} strokeWidth={2.5} />
      </PopoverTrigger>
      <PopoverContent align="start" style={{ padding: 16, width: 260 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--charcoal)", marginBottom: 8 }}>
          Postal code for nearby prices
        </div>
        <form onSubmit={submitPostal} style={{ display: "flex", gap: 6, marginBottom: status === "error" ? 6 : 12 }}>
          <input
            value={postalInput}
            onChange={(e) => setPostalInput(e.target.value)}
            placeholder="e.g. L7R 2K3"
            className="input"
            style={{ flex: 1, fontSize: 13 }}
          />
          <button type="submit" disabled={status === "loading"} className="btn btn-primary btn-sm">
            {status === "loading" ? "…" : "Go"}
          </button>
        </form>
        {status === "error" && (
          <div style={{ fontSize: 11.5, color: "var(--red)", marginBottom: 12 }}>
            Couldn&apos;t locate that postal code.
          </div>
        )}
        <div className="field-label" style={{ fontSize: 12, color: "var(--charcoal)", marginBottom: 6 }}>
          Search distance
        </div>
        <select
          value={location.radiusKm}
          onChange={(e) => changeRadius(Number(e.target.value))}
          className="input"
          style={{ fontSize: 13, padding: "6px 8px" }}
        >
          {RADIUS_OPTIONS_KM.map((km) => (
            <option key={km} value={km}>
              Within {km} km
            </option>
          ))}
        </select>
      </PopoverContent>
    </Popover>
  );
}
