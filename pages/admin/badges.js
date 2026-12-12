import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Plus, Check, X, Pencil } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Control panel for the merchandising badge *types* ("New", "Featured",
// "Staff Pick", "Clearance", ...) that staff can assign to products from
// /admin/items. Backed by mk-backend's routers/admin_badges.py
// (GET/POST /admin/badges, PATCH/DELETE /admin/badges/{id}) - deleting a
// badge that's still assigned to any product deactivates it instead (the
// backend's own choice, not enforced here), which is why "Delete" reads
// "Deactivate" once assigned elsewhere and the row just gets a muted
// "Inactive" chip rather than disappearing.

function ColorSwatch({ bg, text }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: 10.5,
        fontWeight: 700,
        padding: "3px 9px",
        borderRadius: "var(--radius-pill)",
        background: bg,
        color: text,
        whiteSpace: "nowrap",
      }}
    >
      Preview
    </span>
  );
}

function BadgeRow({ badge, onSaved, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(badge.label);
  const [bgColor, setBgColor] = useState(badge.bg_color);
  const [textColor, setTextColor] = useState(badge.text_color);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/admin/badges/${badge.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label, bg_color: bgColor, text_color: textColor }),
    });
    if (res.ok) {
      onSaved(await res.json());
      setEditing(false);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't save that badge.", { variant: "error" });
    }
    setSaving(false);
  }

  async function toggleActive() {
    const res = await fetch(`/api/admin/badges/${badge.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ is_active: !badge.is_active }),
    });
    if (res.ok) {
      onSaved(await res.json());
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't update that badge.", { variant: "error" });
    }
  }

  async function remove() {
    const res = await fetch(`/api/admin/badges/${badge.id}`, { method: "DELETE" });
    if (res.ok) {
      // The backend deactivates (rather than deletes) a badge that's still
      // assigned to any product - either way, refetch this row's real
      // state rather than assuming it's gone.
      const check = await fetch("/api/admin/badges?include_inactive=true");
      const data = await check.json().catch(() => ({ items: [] }));
      const stillExists = data.items?.find((b) => b.id === badge.id);
      onDeleted(badge.id, stillExists || null);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't remove that badge.", { variant: "error" });
    }
  }

  if (editing) {
    return (
      <tr>
        <td colSpan={4}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", padding: "8px 0" }}>
            <div>
              <label className="field-label" htmlFor={`label-${badge.id}`}>
                Label
              </label>
              <input id={`label-${badge.id}`} value={label} onChange={(e) => setLabel(e.target.value)} className="input" style={{ width: 150 }} />
            </div>
            <div>
              <label className="field-label" htmlFor={`bg-${badge.id}`}>
                Background
              </label>
              <input id={`bg-${badge.id}`} type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: 44, height: 34, padding: 2, border: "1px solid var(--light-gray)", borderRadius: "var(--radius-xs)" }} />
            </div>
            <div>
              <label className="field-label" htmlFor={`text-${badge.id}`}>
                Text
              </label>
              <input id={`text-${badge.id}`} type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} style={{ width: 44, height: 34, padding: 2, border: "1px solid var(--light-gray)", borderRadius: "var(--radius-xs)" }} />
            </div>
            <ColorSwatch bg={bgColor} text={textColor} />
            <button type="button" onClick={save} disabled={saving} className="btn btn-dark btn-sm">
              <Check size={14} strokeWidth={2.5} />
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn btn-secondary btn-sm">
              <X size={14} strokeWidth={2.5} />
              Cancel
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td style={{ fontWeight: 600 }}>{badge.key}</td>
      <td>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            padding: "3px 9px",
            borderRadius: "var(--radius-pill)",
            background: badge.bg_color,
            color: badge.text_color,
            whiteSpace: "nowrap",
          }}
        >
          {badge.label}
        </span>
      </td>
      <td>
        <span className={`chip ${badge.is_active ? "chip-success" : "chip-danger"}`}>{badge.is_active ? "Active" : "Inactive"}</span>
      </td>
      <td style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" onClick={() => setEditing(true)} className="btn btn-secondary btn-sm">
          <Pencil size={13} strokeWidth={2.25} />
          Edit
        </button>
        <button type="button" onClick={toggleActive} className="btn btn-secondary btn-sm">
          {badge.is_active ? "Deactivate" : "Reactivate"}
        </button>
        <button type="button" onClick={remove} className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
          Delete
        </button>
      </td>
    </tr>
  );
}

export default function AdminBadgesPage({ staff, initial }) {
  const [badges, setBadges] = useState(initial);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState(null);
  const { showToast } = useToast();

  function updateBadge(updated) {
    setBadges((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }

  function removeBadge(id, replacement) {
    setBadges((prev) => (replacement ? prev.map((b) => (b.id === id ? replacement : b)) : prev.filter((b) => b.id !== id)));
  }

  async function createBadge(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/badges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, label }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || "Couldn't create that badge.");
        return;
      }
      const created = await res.json();
      setBadges((prev) => [...prev, created]);
      setKey("");
      setLabel("");
      setCreating(false);
      showToast("Badge created");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Product badges | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Product badges</h1>
        <button type="button" onClick={() => setCreating((v) => !v)} className="btn btn-primary btn-sm">
          <Plus size={15} strokeWidth={2.25} />
          New badge
        </button>
      </div>
      <p style={{ fontSize: 12.5, color: "var(--muted-gray)", marginTop: -10, marginBottom: 18 }}>
        Assign these to individual products from the <Link href="/admin/items">Items</Link> page. Deactivating a badge hides it on the storefront immediately, without removing which products it was assigned to.
      </p>

      {creating && (
        <form onSubmit={createBadge} className="card card-pad" style={{ marginBottom: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div>
            <label className="field-label" htmlFor="badge-key">
              Key (unique, no spaces)
            </label>
            <input id="badge-key" value={key} onChange={(e) => setKey(e.target.value)} placeholder="limited_edition" required className="input" style={{ width: 180 }} />
          </div>
          <div>
            <label className="field-label" htmlFor="badge-label">
              Display label
            </label>
            <input id="badge-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Limited Edition" required className="input" style={{ width: 200 }} />
          </div>
          <button type="submit" className="btn btn-dark btn-sm" disabled={submitting}>
            {submitting ? "Creating…" : "Create badge"}
          </button>
        </form>
      )}
      {error && <div style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 14 }}>{error}</div>}

      {badges.length === 0 ? (
        <div className="empty-state">No badge types yet. Create one to get started.</div>
      ) : (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Preview</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {badges.map((b) => (
                <BadgeRow key={b.id} badge={b} onSaved={updateBadge} onDeleted={removeBadge} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "badges");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/badges?include_inactive=true", req);
  return { props: { staff: guard.staff, initial: data?.items ?? [] } };
}
