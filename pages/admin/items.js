import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { Search, ImageOff, Pencil, Check, X } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import TablePagination from "@/components/admin/TablePagination";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/lib/ToastContext";

const PAGE_SIZE = 50;

function BadgesCell({ item, allBadges, onSaved }) {
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  const assignedIds = new Set((item.badges || []).map((b) => b.id));
  const available = allBadges.filter((b) => !assignedIds.has(b.id));

  async function unassign(badgeId) {
    setBusy(true);
    const res = await fetch(`/api/admin/products/${item.id}/badges/${badgeId}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      onSaved(item.id, { badges: data.items });
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't remove that badge.", { variant: "error" });
    }
    setBusy(false);
  }

  async function assign(e) {
    const badgeId = Number(e.target.value);
    if (!badgeId) return;
    setBusy(true);
    const res = await fetch(`/api/admin/products/${item.id}/badges`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ badge_id: badgeId }),
    });
    if (res.ok) {
      const data = await res.json();
      onSaved(item.id, { badges: data.items });
      setAdding(false);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't assign that badge.", { variant: "error" });
    }
    setBusy(false);
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center" }}>
      {(item.badges || []).map((b) => (
        <span
          key={b.id}
          style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5, fontWeight: 700, padding: "3px 6px 3px 9px", borderRadius: "var(--radius-pill)", background: b.bg_color, color: b.text_color, whiteSpace: "nowrap" }}
        >
          {b.label}
          <button
            type="button"
            onClick={() => unassign(b.id)}
            disabled={busy}
            aria-label={`Remove ${b.label} badge`}
            style={{ display: "flex", background: "transparent", border: "none", cursor: "pointer", padding: 0, color: "inherit" }}
          >
            <X size={10} strokeWidth={3} />
          </button>
        </span>
      ))}
      {adding ? (
        <select autoFocus onChange={assign} onBlur={() => setAdding(false)} disabled={busy} className="input" style={{ padding: "3px 6px", fontSize: 11, width: "auto" }}>
          <option value="">Add badge…</option>
          {available.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
      ) : (
        available.length > 0 && (
          <button type="button" onClick={() => setAdding(true)} className="btn-ghost" style={{ fontSize: 11, fontWeight: 600, border: "1px dashed var(--light-gray)", borderRadius: "var(--radius-pill)", padding: "3px 8px", background: "transparent", cursor: "pointer" }}>
            + Badge
          </button>
        )
      )}
    </div>
  );
}

function PriceCell({ item, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(item.retail_price_cad ?? "");
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/admin/products/${item.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ retail_price_cad: value === "" ? null : Number(value) }),
    });
    if (res.ok) {
      const updated = await res.json();
      onSaved(item.id, { retail_price_cad: updated.retail_price_cad });
      setEditing(false);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't save that price.", { variant: "error" });
    }
    setSaving(false);
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, width: "100%", background: "transparent", border: "none", cursor: "pointer", padding: 0, font: "inherit", fontVariantNumeric: "tabular-nums", color: item.retail_price_cad != null ? "inherit" : "var(--muted-gray)" }}
      >
        {item.retail_price_cad != null ? formatCurrency(item.retail_price_cad) : "Not priced"}
        <Pencil size={12} strokeWidth={2.25} color="var(--muted-gray)" />
      </button>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
      <input
        type="number"
        step="0.01"
        min="0"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="input"
        style={{ width: 90, padding: "5px 7px", fontSize: 12 }}
      />
      <button type="button" onClick={save} disabled={saving} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0, display: "flex" }} aria-label="Save price">
        <Check size={16} strokeWidth={2.5} color="var(--teal-700)" />
      </button>
      <button type="button" onClick={() => setEditing(false)} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0, display: "flex" }} aria-label="Cancel">
        <X size={16} strokeWidth={2.5} color="var(--muted-gray)" />
      </button>
    </div>
  );
}

export default function AdminItemsPage({ staff, categories, allBadges, initial }) {
  const router = useRouter();
  const [items, setItems] = useState(initial.items);
  const [total] = useState(initial.total);
  const [q, setQ] = useState(router.query.q || "");
  const { showToast } = useToast();

  const page = Number(router.query.page || 0);
  const category = router.query.category || "";
  const missingPrice = router.query.missing_price === "true";

  function pushQuery(next) {
    router.push({ pathname: "/admin/items", query: { ...router.query, ...next } });
  }

  function runSearch(e) {
    e.preventDefault();
    pushQuery({ q, page: 0 });
  }

  function updateItem(id, patch) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function toggleDelisted(item) {
    const action = item.is_delisted ? "relist" : "delist";
    const res = await fetch(`/api/admin/products/${item.id}/${action}`, { method: "POST" });
    if (res.ok) {
      const updated = await res.json();
      updateItem(item.id, { is_delisted: updated.is_delisted });
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || `Couldn't ${action} that product.`, { variant: "error" });
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Products | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Products</h1>
        {/* Product badges (badge *type* management - colors/labels like "New"/
            "Featured"/"Clearance") used to be its own top-level nav item;
            badge *assignment* already happens per-row right here via
            BadgesCell, so it's reachable from the one place staff actually
            need it instead of a separate sidebar entry. */}
        <Link href="/admin/badges" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--teal-700)" }}>
          Manage badge types →
        </Link>
      </div>

      <form onSubmit={runSearch} style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div className="mk-search" style={{ background: "#fff", maxWidth: 320 }}>
          <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or brand…" />
          <button type="submit">Filter</button>
        </div>
        <select className="input" style={{ maxWidth: 180 }} value={category} onChange={(e) => pushQuery({ category: e.target.value, page: 0 })}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
          <input type="checkbox" checked={missingPrice} onChange={(e) => pushQuery({ missing_price: e.target.checked ? "true" : "", page: 0 })} />
          Missing price only
        </label>
        <span style={{ fontSize: 12.5, color: "var(--muted-gray)" }}>{total.toLocaleString()} products</span>
      </form>

      {items.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Search size={20} strokeWidth={2} />
          </div>
          No products found.
        </div>
      )}

      {items.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Category</th>
                <th>Badges</th>
                <th className="num-cell">Price</th>
                <th>Image</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>
                    <Link href={`/admin/product360/${item.id}`} style={{ color: "inherit" }}>
                      {item.product_name}
                    </Link>
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.brand || "—"}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.category || "—"}</td>
                  <td style={{ minWidth: 160 }}>
                    <BadgesCell item={item} allBadges={allBadges} onSaved={updateItem} />
                  </td>
                  <td className="num-cell">
                    <PriceCell item={item} onSaved={updateItem} />
                  </td>
                  <td>{item.has_image ? <Check size={15} strokeWidth={2.25} color="var(--teal-700)" /> : <ImageOff size={15} strokeWidth={2.25} color="var(--muted-gray)" />}</td>
                  <td>
                    <span className={`chip ${item.is_delisted ? "chip-danger" : "chip-success"}`}>{item.is_delisted ? "Delisted" : "Active"}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => toggleDelisted(item)}
                      className="btn btn-secondary btn-sm"
                      style={{ borderColor: item.is_delisted ? "var(--teal)" : "var(--red)", color: item.is_delisted ? "var(--teal)" : "var(--red)" }}
                    >
                      {item.is_delisted ? "Relist" : "Delist"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={(nextPage) => pushQuery({ page: nextPage })} />
    </AdminShell>
  );
}

export async function getServerSideProps({ req, query }) {
  const guard = await requireStaffForTab(req, "items");
  if (guard.redirect) return guard;

  const page = Number(query.page || 0);
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
  if (typeof query.q === "string" && query.q) params.set("q", query.q);
  if (typeof query.category === "string" && query.category) params.set("category", query.category);
  if (query.missing_price === "true") params.set("missing_price", "true");

  const [data, categoriesData, badgesData] = await Promise.all([
    getAdminJson(`/admin/items?${params.toString()}`, req),
    getAdminJson("/admin/items/categories", req),
    getAdminJson("/admin/badges", req),
  ]);

  return {
    props: {
      staff: guard.staff,
      categories: categoriesData?.items ?? [],
      allBadges: badgesData?.items ?? [],
      initial: data ?? { total: 0, items: [] },
    },
  };
}
