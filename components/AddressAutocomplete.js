import { useEffect, useRef, useState } from "react";

// Debounced street-address autofill, backed by GET /api/geocode/search
// (Nominatim, see mk-backend/app/geocoding.py's nominatim_search_addresses)
// - same debounce-on-the-client responsibility SearchAutocomplete.js
// already has for product search, just a different endpoint/shape.
// Picking a suggestion also hands back its postal_code/lat/lng so the
// caller can fill those fields too, not just the address text - the
// customer shouldn't have to separately look up and retype their own
// postal code right after picking the exact address that implies it.
//
// Controlled like a plain text input (value/onChange) so the parent form
// still owns the typed text even before any suggestion is picked.

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 400;

export default function AddressAutocomplete({ id, value, onChange, onSelect, placeholder, required }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode/search?q=${encodeURIComponent(value)}`);
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(data.items || []);
        setOpen((data.items || []).length > 0);
        setHighlighted(-1);
      } catch {
        // A failed/slow autocomplete shouldn't block typing a plain
        // address by hand - just leave the dropdown closed.
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(debounceRef.current);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function pick(suggestion) {
    onChange(suggestion.address);
    onSelect?.(suggestion);
    setOpen(false);
  }

  function handleKeyDown(e) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && highlighted >= 0) {
      e.preventDefault();
      pick(suggestions[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <input
        id={id}
        className="input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        required={required}
      />
      {open && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          style={{
            position: "absolute",
            zIndex: 20,
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            background: "#fff",
            border: "1px solid var(--light-gray)",
            borderRadius: "var(--radius-sm)",
            boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
            maxHeight: 220,
            overflowY: "auto",
            listStyle: "none",
            padding: 4,
          }}
        >
          {suggestions.map((s, i) => (
            <li key={`${s.address}-${s.latitude}-${s.longitude}`} role="option" aria-selected={i === highlighted}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "8px 10px",
                  border: "none",
                  background: i === highlighted ? "var(--teal-tint)" : "transparent",
                  cursor: "pointer",
                  fontSize: 13,
                  borderRadius: "var(--radius-xs)",
                }}
              >
                {s.address}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
