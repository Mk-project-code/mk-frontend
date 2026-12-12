import Head from "next/head";
import { useState } from "react";
import { MapPin, Plus, Star, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import AddressAutocomplete from "@/components/AddressAutocomplete";
import { getCurrentUser } from "@/lib/auth";
import { getAddresses } from "@/lib/accountData";
import { useToast } from "@/lib/ToastContext";
import EmptyState from "@/components/EmptyState";

// A saved-address book (label/address/postal/unit/buzzer + a default) - a
// real, self-contained feature backed by mk-backend/app/routers/
// addresses.py. Every save is checked server-side against the store's
// 30km delivery radius (app/delivery.py) - drivers never go up to an
// individual unit (customer comes down to the vehicle, for driver
// safety), so unit_number here is for the customer's own record only;
// buzzer_code covers either a literal buzzer code or a name to page at
// an intercom, whichever the building uses.

const emptyForm = { label: "", address: "", postal_code: "", unit_number: "", buzzer_code: "", is_default: false };

export default function DeliveryPage({ user, addresses: initialAddresses }) {
  const [addresses, setAddresses] = useState(initialAddresses);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  async function addAddress(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        showToast(body?.detail || "Couldn't save that address. Please try again.", { variant: "error" });
        return;
      }
      const data = await res.json();
      setAddresses(data.items);
      setForm(emptyForm);
      setAdding(false);
    } finally {
      setSaving(false);
    }
  }

  async function setDefault(id) {
    const res = await fetch(`/api/addresses/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ is_default: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.items);
    } else {
      showToast("Couldn't update that address. Please try again.", { variant: "error" });
    }
  }

  async function remove(id) {
    const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.items);
    } else {
      showToast("Couldn't remove that address. Please try again.", { variant: "error" });
    }
  }

  if (!user) {
    return (
      <>
        <Navbar title="Delivery" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your saved addresses.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Delivery | MontKailash</title>
      </Head>
      <Navbar title="Delivery" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 560 }}>
          <div className="section-heading" style={{ marginBottom: 18 }}>
            <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: 0, color: "var(--deep-navy)" }}>Delivery</h1>
            {!adding && (
              <button onClick={() => setAdding(true)} className="btn btn-secondary btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Plus size={14} strokeWidth={2.5} />
                Add address
              </button>
            )}
          </div>

          {adding && (
            <form onSubmit={addAddress} className="card card-pad" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
                <div>
                  <label className="field-label" htmlFor="address-label">
                    Label
                  </label>
                  <input
                    id="address-label"
                    className="input"
                    placeholder="e.g. Home, Work"
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="address-street">
                    Street address
                  </label>
                  <AddressAutocomplete
                    id="address-street"
                    placeholder="Start typing your address…"
                    value={form.address}
                    onChange={(address) => setForm((f) => ({ ...f, address }))}
                    onSelect={(s) => setForm((f) => ({ ...f, address: s.address, postal_code: s.postal_code || f.postal_code }))}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="address-postal">
                    Postal code
                  </label>
                  <input
                    id="address-postal"
                    className="input"
                    placeholder="Postal code"
                    value={form.postal_code}
                    onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="address-unit">
                    Unit number <span style={{ fontWeight: 400, color: "var(--dark-gray)" }}>(if applicable)</span>
                  </label>
                  <input
                    id="address-unit"
                    className="input"
                    placeholder="e.g. 204"
                    value={form.unit_number}
                    onChange={(e) => setForm({ ...form, unit_number: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="address-buzzer">
                    Buzzer code / name to page <span style={{ fontWeight: 400, color: "var(--dark-gray)" }}>(if an apartment)</span>
                  </label>
                  <input
                    id="address-buzzer"
                    className="input"
                    placeholder="e.g. #204 or your name"
                    value={form.buzzer_code}
                    onChange={(e) => setForm({ ...form, buzzer_code: e.target.value })}
                  />
                </div>
                <p style={{ fontSize: 11.5, color: "var(--dark-gray)", margin: 0 }}>
                  Our drivers never go up to individual units for safety. We&apos;ll use this to page you down to the vehicle.
                </p>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--dark-gray)" }}>
                  <input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
                  Set as default
                </label>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? "Saving…" : "Save address"}
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => { setAdding(false); setForm(emptyForm); }}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {addresses.map((a) => (
              <div key={a.id} className="card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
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
                    <MapPin size={16} strokeWidth={2.25} />
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                      {a.label}
                      {a.is_default && (
                        <span className="chip chip-instock" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10 }}>
                          <Star size={10} strokeWidth={2.5} />
                          Default
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                      {a.address}
                      {a.unit_number ? `, Unit ${a.unit_number}` : ""} · {a.postal_code}
                    </div>
                    {a.buzzer_code && (
                      <div style={{ fontSize: 11.5, color: "var(--dark-gray)", marginTop: 2 }}>Buzzer/name to page: {a.buzzer_code}</div>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4, flex: "none" }}>
                  {!a.is_default && (
                    <button onClick={() => setDefault(a.id)} className="btn-ghost" style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--route-blue)", fontSize: 12, fontWeight: 700, padding: "6px 10px", borderRadius: "var(--radius-xs)" }}>
                      Set default
                    </button>
                  )}
                  <button
                    onClick={() => remove(a.id)}
                    aria-label="Delete address"
                    className="btn-ghost"
                    style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "none", background: "transparent", cursor: "pointer", color: "var(--red)", fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: "var(--radius-xs)" }}
                  >
                    <Trash2 size={13} strokeWidth={2.25} />
                  </button>
                </div>
              </div>
            ))}
            {addresses.length === 0 && !adding && (
              <EmptyState
                icon={MapPin}
                title="No saved addresses yet"
                description="Add one to reuse it at checkout without retyping it every time."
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
  if (!user) return { props: { user: null, addresses: [] } };
  const addresses = await getAddresses(req);
  return { props: { user, addresses: addresses?.items ?? [] } };
}
