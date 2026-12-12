import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { MapPin, Navigation } from "lucide-react";
import { STORES, getStoredStore, setStoredStore, todaysHours } from "@/lib/stores";
import { getStoredLocation, setStoredLocation, nearestStore } from "@/lib/location";

// Matches MontKailash.dc.html's age-gate block (isAgeGate / ageNotConfirmed /
// ageExited / ageConfirmed) exactly — colors, copy and layout are ported
// from the .dc.html source, not the design-plan brief.

const AGE_STORAGE_KEY = "mk_age_confirmed";

const badgeStyle = {
  width: 56,
  height: 56,
  borderRadius: "50%",
  background: "var(--teal-tint)",
  color: "var(--teal)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 24,
  fontWeight: 800,
  margin: "0 auto 20px",
};

export default function AgeGate({ children }) {
  const router = useRouter();
  // step: null (loading from storage) | "not-confirmed" | "exited" | "store-picker" | "done"
  const [step, setStep] = useState(null);
  const [selectedStore, setSelectedStore] = useState(STORES[0]);
  const [postalInput, setPostalInput] = useState("");
  const [postalStatus, setPostalStatus] = useState("idle"); // idle | loading | error
  const [savedLocation, setSavedLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  useEffect(() => {
    const ageConfirmed = window.localStorage.getItem(AGE_STORAGE_KEY) === "true";
    setSelectedStore(getStoredStore());
    setSavedLocation(getStoredLocation());
    setStep(ageConfirmed ? "done" : "not-confirmed");
  }, []);

  if (step === null) return null;

  if (step === "done") return children;

  const confirmAge = () => setStep("store-picker");
  const exitAge = () => setStep("exited");
  const backToAge = () => setStep("not-confirmed");
  const useLocation = () => {
    setLocationError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("Location isn't supported in this browser. Try a postal code instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Scoped to picking the nearer of the two real stores, not a full
        // reverse-geocode to a postal code (that's a separate, bigger
        // feature - see submitPostal below for the postal-code path,
        // which does set a real delivery location/radius).
        const nearest = nearestStore(position.coords.latitude, position.coords.longitude, STORES);
        if (nearest) setSelectedStore(nearest);
        setLocating(false);
      },
      (error) => {
        setLocating(false);
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? "Location access was denied. Try a postal code instead."
            : "Couldn't get your location. Try a postal code instead."
        );
      },
      { timeout: 10000 }
    );
  };
  const submitPostal = async () => {
    const postal = postalInput.trim();
    if (!postal) return;
    setPostalStatus("loading");
    try {
      const res = await fetch(`/api/geocode?postal_code=${encodeURIComponent(postal)}`);
      if (!res.ok) throw new Error("geocode failed");
      const { postal_code, latitude, longitude, city, province } = await res.json();
      const radiusKm = savedLocation?.radiusKm;
      setStoredLocation({ postalCode: postal_code, lat: latitude, lng: longitude, city, province, radiusKm });
      setSavedLocation(getStoredLocation());
      setPostalStatus("idle");
      setPostalInput("");
    } catch {
      setPostalStatus("error");
    }
  };
  const continueToSite = () => {
    window.localStorage.setItem(AGE_STORAGE_KEY, "true");
    setStoredStore(selectedStore.id);
    setStep("done");
    router.push("/");
  };

  return (
    <div className="surface-navy" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div className="card" style={{ maxWidth: 440, width: "100%", background: "var(--cream)", border: "none", padding: "40px 36px", textAlign: "center", boxShadow: "var(--shadow-lg)" }} role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
        <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 46, marginBottom: 10 }} />
        <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: 28 }}>Cannabis Retail · Ontario</div>

        {step === "not-confirmed" && (
          <>
            <div style={badgeStyle}>19+</div>
            <h1 id="age-gate-title" style={{ fontSize: 20, fontWeight: 700, margin: "0 0 10px", color: "var(--charcoal)" }}>
              You must be 19 years of age or older to enter this site
            </h1>
            <p style={{ fontSize: 14, color: "var(--dark-gray)", lineHeight: 1.55, margin: "0 0 26px" }}>
              This site sells regulated cannabis products available only to adults in Ontario. Confirming does
              not verify identification. Proof of age is required at pickup or delivery.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button onClick={confirmAge} className="btn btn-primary">
                I am 19 or older
              </button>
              <button onClick={exitAge} className="btn btn-secondary">
                Exit
              </button>
            </div>
            <p style={{ fontSize: 12, color: "var(--muted-gray)", marginTop: 22 }}>
              By continuing you agree to our{" "}
              <Link href="/legal?doc=terms" style={{ color: "var(--dark-gray)", textDecoration: "underline" }}>
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/legal?doc=privacy" style={{ color: "var(--dark-gray)", textDecoration: "underline" }}>
                Privacy Policy
              </Link>
              .
            </p>
          </>
        )}

        {step === "exited" && (
          <>
            <h1 id="age-gate-title" style={{ fontSize: 18, fontWeight: 700, margin: "0 0 10px" }}>
              You&apos;ve left the cannabis section
            </h1>
            <p style={{ fontSize: 14, color: "var(--dark-gray)", margin: "0 0 24px" }}>
              No cannabis content was shown. You can return at any time.
            </p>
            <button onClick={backToAge} className="btn btn-primary">
              Return
            </button>
          </>
        )}

        {step === "store-picker" && (
          <>
            <div style={badgeStyle}>
              <MapPin size={24} strokeWidth={2} />
            </div>
            <h1 id="age-gate-title" style={{ fontSize: 20, fontWeight: 700, margin: "0 0 10px" }}>
              Find your store
            </h1>
            <p style={{ fontSize: 14, color: "var(--dark-gray)", lineHeight: 1.55, margin: "0 0 22px" }}>
              Location helps us show your selected store&apos;s exact prices and stock. You can also enter a
              postal code manually.
            </p>
            <button onClick={useLocation} disabled={locating} className="btn btn-primary btn-block" style={{ marginBottom: locationError ? 6 : 12 }}>
              <Navigation size={15} strokeWidth={2.25} />
              {locating ? "Locating…" : "Use my location"}
            </button>
            {locationError && (
              <p style={{ fontSize: 12, color: "var(--red)", textAlign: "left", margin: "0 0 12px" }}>{locationError}</p>
            )}
            <div style={{ display: "flex", gap: 8, marginBottom: postalStatus === "error" ? 6 : 18 }}>
              <input
                value={postalInput}
                onChange={(e) => setPostalInput(e.target.value)}
                placeholder="Postal code (e.g. L7R 2K3)"
                className="input"
                style={{ flex: 1 }}
              />
              <button
                onClick={submitPostal}
                disabled={postalStatus === "loading"}
                className="btn-dark"
                style={{ border: "none", borderRadius: "var(--radius-sm)", padding: "0 18px", fontSize: 13, fontWeight: 600, cursor: postalStatus === "loading" ? "wait" : "pointer" }}
              >
                {postalStatus === "loading" ? "Locating…" : "Go"}
              </button>
            </div>
            {postalStatus === "error" && (
              <p style={{ fontSize: 12, color: "var(--red)", textAlign: "left", margin: "0 0 12px" }}>
                Couldn&apos;t locate that postal code. Check it and try again.
              </p>
            )}
            {savedLocation?.postalCode && (
              <p style={{ fontSize: 12, color: "var(--teal-700)", textAlign: "left", margin: "0 0 12px", fontWeight: 600 }}>
                Comparing prices near {savedLocation.postalCode} · within {savedLocation.radiusKm} km
              </p>
            )}
            <div className="card" style={{ textAlign: "left", padding: "14px 16px" }}>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: 6 }}>Selected store</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--deep-navy)" }}>{selectedStore.name}</div>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                {selectedStore.address} · {todaysHours(selectedStore)} today
              </div>
            </div>
            <button onClick={continueToSite} className="btn btn-primary btn-block" style={{ fontWeight: 700, marginTop: 20 }}>
              Continue to MontKailash
            </button>
          </>
        )}
      </div>
    </div>
  );
}
