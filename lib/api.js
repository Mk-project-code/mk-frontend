const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    throw new Error(`API ${path} failed with ${res.status}`);
  }
  return res.json();
}

export function listProducts({
  q,
  category,
  subCategory,
  brand,
  size,
  plantType,
  craft,
  ontarioGrown,
  store,
  minPrice,
  maxPrice,
  thcMin,
  thcMax,
  cbdMin,
  cbdMax,
  hideOutOfStock,
  hideUnpriced,
  sort,
  limit = 24,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (subCategory) params.set("sub_category", subCategory);
  if (brand) params.set("brand", brand);
  if (size) params.set("size", size);
  if (plantType) params.set("plant_type", plantType);
  if (craft != null) params.set("craft", craft);
  if (ontarioGrown != null) params.set("ontario_grown", ontarioGrown);
  if (store) params.set("store", store);
  if (minPrice != null) params.set("min_price", minPrice);
  if (maxPrice != null) params.set("max_price", maxPrice);
  if (thcMin != null) params.set("thc_min", thcMin);
  if (thcMax != null) params.set("thc_max", thcMax);
  if (cbdMin != null) params.set("cbd_min", cbdMin);
  if (cbdMax != null) params.set("cbd_max", cbdMax);
  if (hideOutOfStock) params.set("hide_out_of_stock", "true");
  if (hideUnpriced) params.set("hide_unpriced", "true");
  if (sort) params.set("sort", sort);
  params.set("limit", limit);
  params.set("offset", offset);
  return apiGet(`/products?${params.toString()}`);
}

// Distinct brand/plant-type/size values + THC/CBD bounds for the
// Shop/Search filter sidebar (components/ProductFilters.js) - see GET
// /products/facets. `size` is deliberately not accepted here (unlike
// listProducts) - the backend scopes the sizes facet by every *other*
// active filter so callers should never pass size back in, or checking
// one size would filter every other size out of its own checkbox list.
export function getProductFacets({
  category,
  subCategory,
  brand,
  plantType,
  craft,
  ontarioGrown,
  minPrice,
  maxPrice,
  thcMin,
  thcMax,
  cbdMin,
  cbdMax,
  hideUnpriced,
  q,
} = {}) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (subCategory) params.set("sub_category", subCategory);
  if (brand) params.set("brand", brand);
  if (plantType) params.set("plant_type", plantType);
  if (craft != null) params.set("craft", craft);
  if (ontarioGrown != null) params.set("ontario_grown", ontarioGrown);
  if (minPrice != null) params.set("min_price", minPrice);
  if (maxPrice != null) params.set("max_price", maxPrice);
  if (thcMin != null) params.set("thc_min", thcMin);
  if (thcMax != null) params.set("thc_max", thcMax);
  if (cbdMin != null) params.set("cbd_min", cbdMin);
  if (cbdMax != null) params.set("cbd_max", cbdMax);
  if (hideUnpriced) params.set("hide_unpriced", "true");
  const qs = params.toString();
  return apiGet(`/products/facets${qs ? `?${qs}` : ""}`);
}

export function getProduct(id, { store } = {}) {
  const params = new URLSearchParams();
  if (store) params.set("store", store);
  const qs = params.toString();
  return apiGet(`/products/${id}${qs ? `?${qs}` : ""}`);
}

// Real competitor prices (scraper-service/sources/competitor_pricing.py),
// linked by product_id - see that module's docstring. `offers` is often
// empty (most competitor listings don't confidently match a product yet),
// which is an honest result, not a loading/error state. Passing
// lat/lng (+ optional radiusKm - see lib/location.js) limits offers to
// real distance from those coordinates and adds `distance_km` to each one.
export function getProductMarket(id, { lat, lng, radiusKm } = {}) {
  const params = new URLSearchParams();
  if (lat != null && lng != null) {
    params.set("lat", lat);
    params.set("lng", lng);
    if (radiusKm != null) params.set("radius_km", radiusKm);
  }
  const qs = params.toString();
  return apiGet(`/products/${id}/market${qs ? `?${qs}` : ""}`);
}

// Sitewide "how do our prices compare to nearby competitors" aggregate -
// same real matched CompetitorPrice data getProductMarket above uses for
// one product, just averaged across every product with a real match. See
// mk-backend's routers/products.py get_market_savings_summary for exactly
// how it's computed.
export function getMarketSavingsSummary() {
  return apiGet("/products/market-savings-summary");
}

export function listStores() {
  return apiGet("/stores");
}
