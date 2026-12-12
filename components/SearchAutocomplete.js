import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

// Debounced product-name/brand autosuggest, extracted out of Navbar.js so
// the homepage hero search box (which used to be a bare form with no
// suggestions at all) gets the same behavior instead of a second,
// drifting copy of this logic: reuses the existing /api/products
// passthrough (pages/api/products/index.js) rather than a new endpoint,
// so the browser still never talks to mk-backend directly. First result
// highlighted by default, Arrow Up/Down/Escape, outside-click close,
// Enter/click navigates straight to the product.
//
// `id` must be unique per instance - the homepage renders this component
// twice at once (Navbar's copy + the hero's), and duplicate DOM ids would
// break the aria-controls/label wiring for whichever renders second.

const SUGGESTION_LIMIT = 8;
// Fetched separately from SUGGESTION_LIMIT: a popular strain name can match
// 100+ rows across a dozen category/sub_category combos (e.g. "Pink Kush" -
// Dried Flower, Pre-Rolls, Vape Cartridges, Hash, Resin...), but the API's
// relevance order (prefix-match, then product_name) packs same-format
// brand/size variants together, so the plain top-8 can be one format only.
// Fetching a wider candidate pool and diversifying by format (see
// diversifyByFormat below) before slicing to SUGGESTION_LIMIT fixes that -
// still well under GET /products' own limit=100 cap, no backend change.
const CANDIDATE_FETCH_LIMIT = 40;
const SUGGESTION_DEBOUNCE_MS = 200;

// Buckets `items` by (category, sub_category) in order of first appearance
// (preserving the API's relevance ranking), then round-robins one item per
// bucket per pass until `limit` is reached. A query that only matches one
// format is a no-op - this only kicks in when a search genuinely spans
// multiple product formats.
function diversifyByFormat(items, limit) {
  const buckets = [];
  const bucketByKey = new Map();
  for (const item of items) {
    const key = `${item.category}::${item.sub_category}`;
    let bucket = bucketByKey.get(key);
    if (!bucket) {
      bucket = [];
      bucketByKey.set(key, bucket);
      buckets.push(bucket);
    }
    bucket.push(item);
  }

  const result = [];
  let round = 0;
  while (result.length < limit) {
    let addedThisRound = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        result.push(bucket[round]);
        addedThisRound = true;
        if (result.length >= limit) break;
      }
    }
    if (!addedThisRound) break;
    round++;
  }
  return result;
}

export default function SearchAutocomplete({
  id = "site-search",
  formClassName = "mk-search",
  formStyle,
  wrapperStyle,
  placeholder = "Search products, brands, formats…",
  buttonLabel = "Search",
  iconColor = "var(--muted-gray)",
  showLeadingIcon = true,
  defaultValue = "",
}) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const debounceRef = useRef(null);
  const wrapRef = useRef(null);
  // Tracks the most recently *fired* request - the debounce above only
  // cancels a pending *timer*, not a fetch already in flight, so a slower
  // older-query response could otherwise resolve after a faster newer one
  // and overwrite it. Each fired request captures its own id; a response
  // only applies if no newer request has been fired since.
  const requestIdRef = useRef(0);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    const query = q.trim();
    if (!query) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const requestId = ++requestIdRef.current;
      try {
        const res = await fetch(`/api/products?q=${encodeURIComponent(query)}&limit=${CANDIDATE_FETCH_LIMIT}`);
        if (!res.ok) return;
        const data = await res.json();
        if (requestId !== requestIdRef.current) return; // a newer request has since fired - this response is stale
        const diversified = diversifyByFormat(data.items || [], SUGGESTION_LIMIT);
        setSuggestions(diversified);
        setSuggestionsOpen(diversified.length > 0);
        setHighlightedIndex(0); // first result highlighted by default
      } catch (err) {
        // Autosuggest failure shouldn't block typing/searching - the Search
        // button/Enter fallback to /search still works - but log it so a
        // real reachability break (e.g. NEXT_PUBLIC_API_BASE pointing at the
        // wrong port) is visible instead of just an autosuggest dropdown
        // that silently never opens.
        console.error("Search autosuggest failed:", err);
      }
    }, SUGGESTION_DEBOUNCE_MS);
    return () => clearTimeout(debounceRef.current);
  }, [q]);

  useEffect(() => {
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setSuggestionsOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function goToSuggestion(product) {
    setSuggestionsOpen(false);
    setQ("");
    router.push(`/products/${product.id}`);
  }

  function onSearch(e) {
    e.preventDefault();
    if (suggestionsOpen && suggestions[highlightedIndex]) {
      goToSuggestion(suggestions[highlightedIndex]);
      return;
    }
    setSuggestionsOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function onKeyDown(e) {
    if (!suggestionsOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Escape") {
      setSuggestionsOpen(false);
    }
  }

  const listboxId = `${id}-suggestions`;

  return (
    <div ref={wrapRef} style={{ position: "relative", flex: 1, minWidth: 180, ...wrapperStyle }}>
      <form onSubmit={onSearch} className={formClassName} style={formStyle}>
        {showLeadingIcon && <Search size={16} color={iconColor} strokeWidth={2.25} />}
        <label htmlFor={id} className="skip-link">
          Search products
        </label>
        <input
          id={id}
          type="search"
          role="combobox"
          aria-expanded={suggestionsOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => suggestions.length > 0 && setSuggestionsOpen(true)}
          placeholder={placeholder}
        />
        {formClassName === "mk-search-inline" ? (
          <button type="submit">{buttonLabel}</button>
        ) : (
          // .mk-search-inline (DashboardHeader's search) is already an
          // icon-only circular button at every width, so it's untouched
          // here - this text-button variant (Navbar's + the homepage
          // hero's) is fine at desktop widths, but on mobile it was the
          // thing eating the input's room down to 1-2 legible words (see
          // .mk-search button media rule in globals.css). Rendering both
          // the icon and the label lets that mobile rule swap to
          // icon-only without a second component variant - the label
          // stays in the DOM (visually hidden, not display:none) so the
          // button keeps "Search" as its accessible name either way.
          <button type="submit" className="mk-search-submit">
            <Search size={14} strokeWidth={2.5} aria-hidden="true" className="mk-search-submit-icon" />
            <span className="mk-search-submit-label">{buttonLabel}</span>
          </button>
        )}
      </form>

      {suggestionsOpen && (
        <div
          id={listboxId}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()} // keep the input focused so the click below still registers as a click, not a blur-then-nothing
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            background: "#fff",
            border: "1px solid var(--light-gray)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--shadow-md)",
            zIndex: 50,
            overflow: "hidden",
          }}
        >
          {suggestions.map((p, i) => (
            <div
              key={p.id}
              role="option"
              aria-selected={i === highlightedIndex}
              onMouseEnter={() => setHighlightedIndex(i)}
              onClick={() => goToSuggestion(p)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                padding: "9px 14px",
                cursor: "pointer",
                background: i === highlightedIndex ? "var(--teal-tint)" : "transparent",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--charcoal)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {p.product_name}
                  </div>
                  {/* Same "format" convention as the PDP's FactRow label="Format"
                      (pages/products/[id].js) - sub_category falling back to
                      category. Styled like ProductCard's plant_type pill, scaled
                      down for this row's compact height. */}
                  {(p.sub_category || p.category) && (
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: "var(--radius-pill)",
                        background: "var(--teal-tint)",
                        color: "var(--teal-700)",
                        whiteSpace: "nowrap",
                        flex: "none",
                      }}
                    >
                      {p.sub_category || p.category}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: "var(--dark-gray)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {[p.brand, p.size].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, flex: "none" }}>
                {p.retail_price_cad != null ? formatCurrency(p.retail_price_cad) : "—"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
