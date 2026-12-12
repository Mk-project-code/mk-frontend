import Head from "next/head";
import { useState } from "react";
import { NotebookPen, Plus, Star, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getJournalEntries, getOrders } from "@/lib/accountData";
import { useToast } from "@/lib/ToastContext";
import EmptyState from "@/components/EmptyState";
import { formatDate } from "@/lib/utils";

// "Log strains and effects to track what works for you" - a real,
// self-contained log backed by mk-backend/app/routers/journal.py. An entry
// can point at a real product from the customer's own order history (the
// common case) or a free-text strain name for anything bought elsewhere -
// mk-backend/app/models.py's JournalEntry supports both, matching
// PriceWatch's own "nullable field means something" convention.

const emptyForm = { product_id: "", strain_name: "", effects: "", rating: "", notes: "" };

function RatingStars({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(value === n ? "" : n)}
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          style={{ background: "transparent", border: "none", cursor: "pointer", padding: 2, color: value >= n ? "var(--amber)" : "var(--light-gray)" }}
        >
          <Star size={18} strokeWidth={2} fill={value >= n ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

export default function JournalPage({ user, entries: initialEntries, recentProducts }) {
  const [entries, setEntries] = useState(initialEntries);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const { showToast } = useToast();

  async function addEntry(e) {
    e.preventDefault();
    if (!form.product_id && !form.strain_name.trim()) {
      showToast("Pick a product or enter a strain name.", { variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          product_id: form.product_id ? Number(form.product_id) : null,
          strain_name: form.product_id ? null : form.strain_name.trim() || null,
          effects: form.effects.trim() || null,
          rating: form.rating ? Number(form.rating) : null,
          notes: form.notes.trim() || null,
        }),
      });
      if (!res.ok) {
        showToast("Couldn't save that entry. Please try again.", { variant: "error" });
        return;
      }
      const data = await res.json();
      setEntries(data.items);
      setForm(emptyForm);
      setAdding(false);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/journal/${id}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        setEntries(data.items);
      } else {
        showToast("Couldn't remove that entry. Please try again.", { variant: "error" });
      }
    } finally {
      setDeletingId(null);
    }
  }

  if (!user) {
    return (
      <>
        <Navbar title="Cannabis Journal" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your cannabis journal.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Cannabis Journal | MontKailash</title>
      </Head>
      <Navbar title="Cannabis Journal" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 560 }}>
          <div className="section-heading" style={{ marginBottom: 18 }}>
            <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: 0, color: "var(--deep-navy)" }}>Cannabis Journal</h1>
            {!adding && (
              <button onClick={() => setAdding(true)} className="btn btn-secondary btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Plus size={14} strokeWidth={2.5} />
                Log an entry
              </button>
            )}
          </div>

          {adding && (
            <form onSubmit={addEntry} className="card card-pad" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
                {recentProducts.length > 0 && (
                  <select
                    className="input"
                    value={form.product_id}
                    onChange={(e) => setForm({ ...form, product_id: e.target.value, strain_name: "" })}
                  >
                    <option value="">Free-text strain name instead…</option>
                    {recentProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                {!form.product_id && (
                  <input
                    className="input"
                    placeholder="Strain name"
                    value={form.strain_name}
                    onChange={(e) => setForm({ ...form, strain_name: e.target.value })}
                  />
                )}
                <input
                  className="input"
                  placeholder="Effects (e.g. relaxed, focused, sleepy)"
                  value={form.effects}
                  onChange={(e) => setForm({ ...form, effects: e.target.value })}
                />
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--dark-gray)", marginBottom: 4 }}>Rating</div>
                  <RatingStars value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} />
                </div>
                <textarea
                  className="input"
                  placeholder="Notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  style={{ resize: "vertical" }}
                />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? "Saving…" : "Save entry"}
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => { setAdding(false); setForm(emptyForm); }}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {entries.map((e) => (
              <div key={e.id} className="card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12, minWidth: 0 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: "var(--teal-tint)",
                      color: "var(--teal-700)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <NotebookPen size={16} strokeWidth={2.25} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{e.product?.product_name || e.strain_name}</div>
                    {e.effects && <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>{e.effects}</div>}
                    {e.rating != null && (
                      <div style={{ display: "flex", gap: 1, marginTop: 4, color: "var(--amber)" }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} size={11} strokeWidth={2} fill={e.rating >= n ? "currentColor" : "none"} color={e.rating >= n ? "var(--amber)" : "var(--light-gray)"} />
                        ))}
                      </div>
                    )}
                    {e.notes && <p style={{ fontSize: 12, color: "var(--dark-gray)", margin: "6px 0 0" }}>{e.notes}</p>}
                    <div style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 6 }}>{formatDate(e.created_at)}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => remove(e.id)}
                  disabled={deletingId === e.id}
                  aria-label="Delete entry"
                  className="btn-ghost"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "none", background: "transparent", cursor: deletingId === e.id ? "default" : "pointer", color: "var(--red)", fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: "var(--radius-xs)", flex: "none" }}
                >
                  <Trash2 size={13} strokeWidth={2.25} />
                </button>
              </div>
            ))}
            {entries.length === 0 && !adding && (
              <EmptyState
                icon={NotebookPen}
                title="No entries yet"
                description="Log a strain and its effects after your next order to start tracking what works for you."
              />
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  if (!user) return { props: { user: null, entries: [], recentProducts: [] } };

  const [entriesData, ordersData] = await Promise.all([getJournalEntries(req), getOrders(req)]);

  // Distinct, most-recently-ordered-first product list for the picker -
  // same dedup shape as lib/dashboard.js's buy-again rail, just names/ids
  // (already on OrderItemPublic) instead of a second product fetch.
  const seen = new Set();
  const recentProducts = [];
  for (const order of ordersData?.items ?? []) {
    for (const item of order.items) {
      if (!seen.has(item.product_id)) {
        seen.add(item.product_id);
        recentProducts.push({ id: item.product_id, name: item.product_name });
      }
    }
  }

  return { props: { user, entries: entriesData?.items ?? [], recentProducts: recentProducts.slice(0, 20) } };
}
