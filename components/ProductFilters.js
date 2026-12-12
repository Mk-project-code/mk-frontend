import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { SlidersHorizontal } from "lucide-react";
import DualRangeSlider from "@/components/DualRangeSlider";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";

// Shared filter sidebar for /products (the "Shop" page reached from the
// navbar's Shop/New/Price Changes/Accessories links) - the format/price
// controls were previously only built client-side on /search over a
// single 100-item batch (see that page's own comment); this version is
// URL-driven so it round-trips through mk-backend's real server-side
// filters (GET /products?category=&max_price=&sort=), which is what makes
// the New/Price Changes/Accessories nav links actually filter the page
// instead of landing on the same unfiltered list.
//
// Availability, brand, plant type, THC%, and craft/Ontario-grown sections
// added on top of the original category/price/sort - all URL-driven the
// same way, backed by mk-backend's GET /products/facets for the brand/
// plant-type checklists and THC bounds (see lib/api.js's getProductFacets).

export const CATEGORIES = ["Flower", "Extracts", "Vapes", "Edibles", "Accessories", "Topicals"];
export const MAX_PRICE_CEILING = 120; // matches search.js's existing <input type="range" min="10" max="120">
export const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "new", label: "Newest" },
  { value: "price_drop", label: "Price drops" },
  { value: "trending", label: "Trending this week" },
];
const MAX_BRAND_CHECKBOXES = 12; // facets.brands is already sorted by count desc - show the most common, not a search-within-filter UI
const MAX_SIZE_CHECKBOXES = 6; // the real catalogue has 15+ distinct sizes - collapsed behind "Show more" by default, same reasoning as brand above

// THC quick-select presets, bucketed off the real facets.thc_bounds rather
// than a fixed scale - "High" always means "top of what's actually in the
// catalogue today" instead of a number that could sit above every real
// product. Clicking one sets thc_min/thc_max directly, same URL params the
// custom min/max inputs below already write - so a preset and a typed
// range are just two ways to land on the same filter state.
const THC_PRESETS = [
  { key: "low", label: "Low", range: (max) => [0, Math.round(max / 3)] },
  { key: "medium", label: "Medium", range: (max) => [Math.round(max / 3), Math.round((max * 2) / 3)] },
  { key: "high", label: "High", range: (max) => [Math.round((max * 2) / 3), null] },
];

// facets.sizes is sorted by count desc (same shape as brands) - re-sorted
// here by the leading numeric weight so "1g, 3.5g, 7g, 14g, 28g" reads in
// the order a shopper expects instead of "whichever size sells most first".
// Non-numeric sizes (e.g. "Each") sort after every numeric one.
function sortSizes(sizes) {
  return [...sizes].sort((a, b) => {
    const na = Number.parseFloat(a.value);
    const nb = Number.parseFloat(b.value);
    if (Number.isNaN(na) && Number.isNaN(nb)) return a.value.localeCompare(b.value);
    if (Number.isNaN(na)) return 1;
    if (Number.isNaN(nb)) return -1;
    return na - nb;
  });
}

export default function ProductFilters({ categoryCounts = {}, facets = {} }) {
  const router = useRouter();
  const query = router.query;

  // A filter click re-runs getServerSideProps (a real network round-trip,
  // not an instant local re-render) - with no feedback at all, a slow
  // response (a loaded remote DB, a cold dev-server compile) reads as "the
  // checkbox didn't do anything" rather than "still loading". router.events
  // covers this the same way for every filter control below, not just one.
  const [pending, setPending] = useState(false);
  const [sizesExpanded, setSizesExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    const start = (url) => { if (url.split("?")[0] === router.pathname) setPending(true); };
    const done = () => setPending(false);
    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", done);
    router.events.on("routeChangeError", done);
    return () => {
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", done);
      router.events.off("routeChangeError", done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCategories = typeof query.category === "string" ? query.category.split(",").filter(Boolean) : [];
  const selectedSubCategories = typeof query.sub_category === "string" ? query.sub_category.split(",").filter(Boolean) : [];
  const selectedBrands = typeof query.brand === "string" ? query.brand.split(",").filter(Boolean) : [];
  const selectedSizes = typeof query.size === "string" ? query.size.split(",").filter(Boolean) : [];
  const selectedPlantTypes = typeof query.plant_type === "string" ? query.plant_type.split(",").filter(Boolean) : [];

  // facets.sub_categories is a flat [{category, value, count}] list (see
  // GET /products/facets) - grouped here by category so each top-level
  // Format checkbox can show its own sub-categories nested underneath,
  // e.g. Flower -> Dried Flower / Pre-Rolls / Seeds. This is what makes
  // "Flower" and "Pre-Rolls" independently filterable even though
  // Pre-Rolls is stored as a sub_category of Flower, not its own
  // category - selecting "Flower" alone still means "everything in the
  // Flower category" (matches the real OCS taxonomy), but a shopper who
  // only wants dried flower - or only pre-rolls - can now say so.
  const subCategoriesByCategory = {};
  for (const { category, value, count } of facets.sub_categories || []) {
    if (!subCategoriesByCategory[category]) subCategoriesByCategory[category] = [];
    subCategoriesByCategory[category].push({ value, count });
  }
  const maxPrice = query.max_price ? Number(query.max_price) : MAX_PRICE_CEILING;
  const sort = typeof query.sort === "string" ? query.sort : "relevance";
  const showOutOfStock = query.show_out_of_stock === "1";
  // Checked by default - only unchecked when explicitly turned off
  // (show_unpriced=0), unlike showOutOfStock above which defaults off.
  const showUnpriced = query.show_unpriced !== "0";
  const craftOnly = query.craft === "1";
  const ontarioOnly = query.ontario_grown === "1";

  const thcBounds = facets.thc_bounds || {};
  // facets.thc_bounds is now real-data-derived and physically valid (see
  // GET /products/facets's comment on the 0-100 cap) - default to 0-100
  // only when facets haven't loaded at all, not as a guess at the "real"
  // range.
  const thcSliderMin = thcBounds.min ?? 0;
  const thcSliderMax = thcBounds.max ?? 100;

  // Local, uncommitted slider values - same reasoning as localMaxPrice
  // below: dragging shouldn't re-run getServerSideProps on every tick,
  // only on release. Uninitialized (no thc_min/thc_max in the URL) means
  // the full slider range, i.e. no filter.
  const [thcLocalLow, setThcLocalLow] = useState(query.thc_min ? Number(query.thc_min) : thcSliderMin);
  const [thcLocalHigh, setThcLocalHigh] = useState(query.thc_max ? Number(query.thc_max) : thcSliderMax);
  useEffect(() => {
    setThcLocalLow(query.thc_min ? Number(query.thc_min) : thcSliderMin);
    setThcLocalHigh(query.thc_max ? Number(query.thc_max) : thcSliderMax);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.thc_min, query.thc_max, thcSliderMin, thcSliderMax]);

  // Local, uncommitted slider value - navigating (and re-running
  // getServerSideProps) on every drag tick would be excessive; the range
  // input updates this instantly and only pushes the URL on release.
  const [localMaxPrice, setLocalMaxPrice] = useState(maxPrice);
  useEffect(() => setLocalMaxPrice(maxPrice), [maxPrice]);

  function pushQuery(patch) {
    const next = { ...router.query, ...patch, offset: undefined }; // reset pagination on any filter change
    Object.keys(next).forEach((k) => (next[k] == null || next[k] === "") && delete next[k]);
    router.push({ pathname: router.pathname, query: next });
  }

  function toggleInList(current, value, key) {
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    pushQuery({ [key]: next.join(",") || undefined });
  }

  function toggleCategory(cat) {
    const isSelected = selectedCategories.includes(cat);
    const nextCategories = isSelected ? selectedCategories.filter((c) => c !== cat) : [...selectedCategories, cat];
    const patch = { category: nextCategories.join(",") || undefined };
    if (isSelected) {
      // Unchecking a category also drops any of its sub-category
      // selections - otherwise they'd keep silently narrowing results
      // (sub_category alone is enough to filter - see toggleSubCategory)
      // even though the sidebar no longer shows the parent as checked.
      const subValuesForCat = new Set((subCategoriesByCategory[cat] || []).map((s) => s.value));
      const nextSubs = selectedSubCategories.filter((v) => !subValuesForCat.has(v));
      if (nextSubs.length !== selectedSubCategories.length) {
        patch.sub_category = nextSubs.join(",") || undefined;
      }
    }
    pushQuery(patch);
  }

  // Checking just the parent (e.g. "Accessories") with no sub_category
  // param already means "everything in Accessories" server-side (see the
  // comment above subCategoriesByCategory) - but rendering every one of
  // its sub-checkboxes as *unchecked* in that state reads as "nothing's
  // selected" when the opposite is true. So: a category with no explicit
  // sub_category value of its own yet is treated as "all of its
  // sub-categories selected by default", both visually (see the `checked`
  // sub-boxes below) and for toggling (unchecking one, below, narrows
  // down from "all" instead of from "none").
  function subCategoryValuesFor(cat) {
    return (subCategoriesByCategory[cat] || []).map((s) => s.value);
  }

  function explicitSubSelectionFor(cat) {
    const values = new Set(subCategoryValuesFor(cat));
    return selectedSubCategories.filter((v) => values.has(v));
  }

  function isSubCategoryDefaultAll(cat) {
    return selectedCategories.includes(cat) && explicitSubSelectionFor(cat).length === 0;
  }

  function isSubCategoryChecked(cat, value) {
    return isSubCategoryDefaultAll(cat) ? true : selectedSubCategories.includes(value);
  }

  function toggleSubCategory(cat, value) {
    const catValues = subCategoryValuesFor(cat);
    const currentForCat = isSubCategoryDefaultAll(cat) ? catValues : explicitSubSelectionFor(cat);
    const nextForCat = currentForCat.includes(value) ? currentForCat.filter((v) => v !== value) : [...currentForCat, value];

    // Back to every sub-category checked (or the parent not selected at
    // all yet) is the same as the implicit "all" state - write that as no
    // sub_category param for this category, not every value spelled out,
    // matching how "no filter" is represented everywhere else here.
    const isBackToAll = nextForCat.length === catValues.length;
    const othersUnaffected = selectedSubCategories.filter((v) => !catValues.includes(v));
    const mergedSubs = isBackToAll ? othersUnaffected : [...othersUnaffected, ...nextForCat];

    const patch = { sub_category: mergedSubs.join(",") || undefined };
    // Unchecking every sub-category leaves "show nothing from this
    // category" - functionally valid, but a parent checkbox that still
    // reads as checked while its whole sub-list is empty is confusing, so
    // drop the parent too rather than leave that state reachable.
    if (nextForCat.length === 0) {
      patch.category = selectedCategories.filter((c) => c !== cat).join(",") || undefined;
    } else if (!selectedCategories.includes(cat)) {
      // Also selects the parent category if it isn't already, so the
      // sidebar stays honest about what's actually filtering the results.
      patch.category = [...selectedCategories, cat].join(",");
    }
    pushQuery(patch);
  }

  function commitMaxPrice() {
    pushQuery({ max_price: localMaxPrice === MAX_PRICE_CEILING ? undefined : localMaxPrice });
  }

  function commitThc(low, high) {
    // Full range (both thumbs at the slider's own min/max) means "no
    // filter" - write that as clearing the params, not as literally
    // thc_min=0&thc_max=100, so the sidebar's "active filters" state and
    // the Clear-all button agree with what a shopper would call "unset".
    pushQuery({
      thc_min: low > thcSliderMin ? low : undefined,
      thc_max: high < thcSliderMax ? high : undefined,
    });
  }

  function applyThcPreset(preset) {
    if (isThcPresetActive(preset)) {
      // Clicking an already-active preset deselects it back to the full
      // range, rather than being a one-way "set only" control.
      pushQuery({ thc_min: undefined, thc_max: undefined });
      return;
    }
    const [min, max] = preset.range(thcSliderMax);
    pushQuery({ thc_min: min || undefined, thc_max: max ?? undefined });
  }

  function isThcPresetActive(preset) {
    const [min, max] = preset.range(thcSliderMax);
    const currentMin = query.thc_min ? Number(query.thc_min) : 0;
    const currentMax = query.thc_max ? Number(query.thc_max) : null;
    return currentMin === (min || 0) && currentMax === max;
  }

  function clearFilters() {
    router.push({ pathname: router.pathname, query: {} });
  }

  const hasFilters =
    selectedCategories.length > 0 ||
    selectedSubCategories.length > 0 ||
    selectedBrands.length > 0 ||
    selectedSizes.length > 0 ||
    selectedPlantTypes.length > 0 ||
    maxPrice !== MAX_PRICE_CEILING ||
    sort !== "relevance" ||
    showOutOfStock ||
    !showUnpriced ||
    craftOnly ||
    ontarioOnly ||
    query.thc_min ||
    query.thc_max;

  // Captured once and rendered in two places below (the always-in-DOM
  // desktop sidebar, and the mobile Sheet) rather than two separate
  // component instances - both copies read/write the exact same `pending`/
  // `sizesExpanded`/`thcLocalLow`/`thcLocalHigh`/`localMaxPrice` state and
  // the same router.query, since this is still one component closure. No
  // `id` attributes exist anywhere below, so two mounted copies of every
  // checkbox/slider is safe - no accessibility collision.
  const filterFields = (
    <aside
      className="card card-pad"
      style={{ height: "fit-content", opacity: pending ? 0.6 : 1, transition: "opacity 120ms", pointerEvents: pending ? "none" : "auto" }}
      aria-busy={pending}
    >
      <div className="field-label" style={{ marginBottom: 12, fontSize: 13, color: "var(--charcoal)", display: "flex", alignItems: "center", gap: 8 }}>
        Format
        {pending && (
          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--dark-gray)", textTransform: "none", letterSpacing: 0 }}>Updating…</span>
        )}
      </div>
      {CATEGORIES.map((cat) => {
        const subOptions = subCategoriesByCategory[cat] || [];
        const checked = selectedCategories.includes(cat);
        return (
          <div key={cat}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer", whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={checked} onChange={() => toggleCategory(cat)} />
              <span>
                {cat}
                {categoryCounts[cat] != null ? ` (${categoryCounts[cat]})` : ""}
              </span>
            </label>
            {/* Only when this category is checked and actually has more
                than one sub-category worth splitting out (e.g. Flower's
                Dried Flower/Pre-Rolls/Seeds) - collapsed the rest of the
                time so the sidebar isn't 30 checkboxes deep by default.
                Left border + tint ties each row visually to the "Format"
                checkbox it's nested under, rather than reading as its own
                flat, unrelated list. */}
            {checked && subOptions.length > 1 && (
              <div
                style={{
                  marginLeft: 10,
                  marginBottom: 8,
                  paddingLeft: 12,
                  borderLeft: "2px solid var(--teal-tint)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                {subOptions.map(({ value, count }) => (
                  <label
                    key={value}
                    style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "var(--dark-gray)", cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      checked={isSubCategoryChecked(cat, value)}
                      onChange={() => toggleSubCategory(cat, value)}
                      style={{ marginTop: 2, flex: "none" }}
                    />
                    <span style={{ overflowWrap: "anywhere", minWidth: 0 }}>
                      {value} ({count})
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <hr className="divider" />

      <div className="field-label" style={{ fontSize: 13, color: "var(--charcoal)", marginBottom: 8 }}>
        Availability
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
        <input type="checkbox" checked={showOutOfStock} onChange={() => pushQuery({ show_out_of_stock: showOutOfStock ? undefined : "1" })} />
        Show out of stock
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
        <input type="checkbox" checked={showUnpriced} onChange={() => pushQuery({ show_unpriced: showUnpriced ? "0" : undefined })} />
        Show items not priced yet
      </label>

      <hr className="divider" />

      <div className="field-label" style={{ fontSize: 13, color: "var(--charcoal)" }}>
        Max price
      </div>
      <input
        type="range"
        min={10}
        max={MAX_PRICE_CEILING}
        value={localMaxPrice}
        onChange={(e) => setLocalMaxPrice(Number(e.target.value))}
        onMouseUp={commitMaxPrice}
        onTouchEnd={commitMaxPrice}
        onKeyUp={commitMaxPrice}
        style={{ width: "100%" }}
      />
      <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 4 }}>Up to ${localMaxPrice}</div>

      {facets.plant_types?.length > 0 && (
        <>
          <hr className="divider" />
          <div className="field-label" style={{ marginBottom: 12, fontSize: 13, color: "var(--charcoal)" }}>
            Plant type
          </div>
          {facets.plant_types.map(({ value, count }) => (
            <label key={value} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer", whiteSpace: "nowrap" }}>
              <input
                type="checkbox"
                checked={selectedPlantTypes.includes(value)}
                onChange={() => toggleInList(selectedPlantTypes, value, "plant_type")}
              />
              {value} ({count})
            </label>
          ))}
        </>
      )}

      {(thcBounds.min != null || thcBounds.max != null) && (
        <>
          <hr className="divider" />
          <div className="field-label" style={{ marginBottom: 8, fontSize: 13, color: "var(--charcoal)" }}>
            THC %{thcBounds.min != null && thcBounds.max != null ? ` (${thcBounds.min}–${thcBounds.max})` : ""}
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
            {THC_PRESETS.map((preset) => {
              const active = isThcPresetActive(preset);
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => applyThcPreset(preset)}
                  title={active ? "Tap again to clear" : undefined}
                  className="chip"
                  style={{
                    cursor: "pointer",
                    border: "1px solid var(--light-gray)",
                    background: active ? "var(--teal-tint)" : "#fff",
                    color: active ? "var(--teal-700)" : "var(--dark-gray)",
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <DualRangeSlider
            min={thcSliderMin}
            max={thcSliderMax}
            valueLow={thcLocalLow}
            valueHigh={thcLocalHigh}
            onChange={(low, high) => {
              setThcLocalLow(low);
              setThcLocalHigh(high);
            }}
            onCommit={commitThc}
          />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
            <span>{thcLocalLow}%</span>
            <span>{thcLocalHigh}%</span>
          </div>
        </>
      )}

      {facets.brands?.length > 0 && (
        <>
          <hr className="divider" />
          <div className="field-label" style={{ marginBottom: 12, fontSize: 13, color: "var(--charcoal)" }}>
            Brand
          </div>
          {facets.brands.slice(0, MAX_BRAND_CHECKBOXES).map(({ value, count }) => (
            <label key={value} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={selectedBrands.includes(value)} onChange={() => toggleInList(selectedBrands, value, "brand")} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {value} ({count})
              </span>
            </label>
          ))}
        </>
      )}

      <hr className="divider" />

      <div className="field-label" style={{ marginBottom: 8, fontSize: 13, color: "var(--charcoal)" }}>
        Grown
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
        <input type="checkbox" checked={craftOnly} onChange={() => pushQuery({ craft: craftOnly ? undefined : "1" })} />
        Craft
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
        <input type="checkbox" checked={ontarioOnly} onChange={() => pushQuery({ ontario_grown: ontarioOnly ? undefined : "1" })} />
        Ontario grown
      </label>

      {facets.sizes?.length > 0 && (
        <>
          <hr className="divider" />
          <div className="field-label" style={{ marginBottom: 12, fontSize: 13, color: "var(--charcoal)" }}>
            Size
          </div>
          {/* Scoped by every other active filter (see GET /products/facets)
              - checking Flower above narrows this list to sizes Flower
              actually comes in, not the full catalogue's ~15+ sizes. Still
              collapsed behind "Show more" by default even when narrowed,
              so the list doesn't jump in height as filters change. */}
          {sortSizes(facets.sizes)
            .slice(0, sizesExpanded ? undefined : MAX_SIZE_CHECKBOXES)
            .map(({ value, count }) => (
              <label key={value} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer", whiteSpace: "nowrap" }}>
                <input type="checkbox" checked={selectedSizes.includes(value)} onChange={() => toggleInList(selectedSizes, value, "size")} />
                <span>
                  {value} ({count})
                </span>
              </label>
            ))}
          {facets.sizes.length > MAX_SIZE_CHECKBOXES && (
            <button type="button" onClick={() => setSizesExpanded((v) => !v)} className="btn btn-ghost btn-sm" style={{ padding: 0, height: "auto" }}>
              {sizesExpanded ? "Show less" : `Show ${facets.sizes.length - MAX_SIZE_CHECKBOXES} more`}
            </button>
          )}
        </>
      )}

      <hr className="divider" />

      <div className="field-label" style={{ fontSize: 13, color: "var(--charcoal)", marginBottom: 8 }}>
        Sort by
      </div>
      <select value={sort} onChange={(e) => pushQuery({ sort: e.target.value === "relevance" ? undefined : e.target.value })} className="input input-select" style={{ marginBottom: 4 }}>
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {hasFilters && (
        <button onClick={clearFilters} className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 16 }}>
          Clear all
        </button>
      )}
    </aside>
  );

  return (
    <>
      <div className="filters-desktop-wrap">{filterFields}</div>

      <button type="button" className="filters-mobile-trigger" onClick={() => setMobileOpen(true)}>
        <SlidersHorizontal size={16} strokeWidth={2.25} />
        Filters
        {hasFilters && <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--teal)", flex: "none" }} />}
      </button>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        {/* height is an inline style, not a Tailwind class, on purpose -
            SheetContent's own base classes (components/ui/sheet.jsx)
            already set `data-[side=bottom]:h-auto`, which was winning the
            cascade over a `h-[85vh]` class here (neither is more specific
            than the other, so it came down to stylesheet order) and let
            this grow to its full content height instead of capping at 85%
            of the viewport - since it's bottom-anchored, that pushed its
            top edge, and everything in it, hundreds of pixels above the
            screen on a real phone. An inline style always wins regardless
            of class order, so this is the only way to reliably override it. */}
        <SheetContent side="bottom" className="flex flex-col" style={{ height: "85vh", maxHeight: "85vh" }}>
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto" style={{ flex: 1, minHeight: 0, padding: "0 16px" }}>
            {filterFields}
          </div>
          {/* Explicit, always-visible way to dismiss the drawer - the
              SheetContent's own small top-right X (components/ui/sheet.jsx)
              is easy to miss on a phone, especially once this scrolls past
              a full filter list; this stays pinned at the bottom instead. */}
          <SheetFooter className="border-t" style={{ paddingTop: 12 }}>
            <button type="button" className="btn btn-primary btn-block" onClick={() => setMobileOpen(false)}>
              Show results
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
