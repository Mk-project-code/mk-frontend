import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { UserPlus, Check, Users, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import TablePagination from "@/components/admin/TablePagination";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { STORES } from "@/lib/stores";
import { useToast } from "@/lib/ToastContext";

// Matches AdminStaffRoles.dc.html: name/email/store/role(select)/status/
// suspend table + an invite dialog. The source's invite is decorative
// ("simulated in this prototype"); this one really creates the account
// and shows the one-time temp password since there's no email to send it
// to (see mk-backend's POST /admin/staff).

const PAGE_SIZE = 50;

// Brand-portal accounts (see app/models.py's BrandUser) - invited the same
// way as staff above (no self-signup, temp password shown once, no email
// provider wired up). Kept on this page rather than a separate nav item -
// this is account provisioning, same category of admin action as staff
// invites just above, not a daily-use surface like the brand-edits review
// queue (that one does get its own nav item - see AdminNav.js).
function BrandAccountsPanel({ initialItems }) {
  const [items, setItems] = useState(initialItems);
  const [inviting, setInviting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [brandName, setBrandName] = useState("");
  const [tempPassword, setTempPassword] = useState(null);
  const [error, setError] = useState(null);
  const { showToast } = useToast();

  // Same confirm-before-acting pattern as the staff table below - keyed by
  // brand id so each row's pending action is independent:
  // { [id]: "suspend" | "delete" }.
  const [confirmAction, setConfirmAction] = useState({});
  const [busyId, setBusyId] = useState(null);

  function cancelConfirm(id) {
    setConfirmAction((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function toggleSuspend(id) {
    setBusyId(id);
    const res = await fetch(`/api/admin/brands/${id}/toggle-suspend`, { method: "POST" });
    if (res.ok) {
      const updated = await res.json();
      setItems((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't update that account.", { variant: "error" });
    }
    setBusyId(null);
    cancelConfirm(id);
  }

  async function deleteBrand(id) {
    setBusyId(id);
    const res = await fetch(`/api/admin/brands/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((b) => b.id !== id));
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't delete that account.", { variant: "error" });
    }
    setBusyId(null);
    cancelConfirm(id);
  }

  async function invite(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, brand_name: brandName }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || "Couldn't invite that brand account.");
        return;
      }
      const data = await res.json();
      setItems((prev) => [...prev, data.brand].sort((a, b) => a.brand_name.localeCompare(b.brand_name)));
      setTempPassword(data.temp_password);
      setName("");
      setEmail("");
      setBrandName("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card card-pad" style={{ marginTop: 28 }}>
      <div className="section-heading" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>Brand accounts</h2>
        <button type="button" onClick={() => setInviting((v) => !v)} className="btn btn-primary btn-sm">
          <UserPlus size={15} strokeWidth={2.25} />
          Invite brand
        </button>
      </div>

      {inviting && (
        <form onSubmit={invite} className="card card-pad" style={{ marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div>
            <label className="field-label" htmlFor="brand-invite-name">
              Contact name
            </label>
            <input id="brand-invite-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jamie Lee" required className="input" style={{ width: 160 }} />
          </div>
          <div>
            <label className="field-label" htmlFor="brand-invite-email">
              Email
            </label>
            <input id="brand-invite-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jamie@brand.com" type="email" required className="input" style={{ width: 200 }} />
          </div>
          <div>
            <label className="field-label" htmlFor="brand-invite-brandname">
              Brand (exact catalogue spelling)
            </label>
            <input
              id="brand-invite-brandname"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="BLK MKT"
              required
              className="input"
              style={{ width: 180 }}
            />
          </div>
          <button type="submit" className="btn btn-dark btn-sm" disabled={submitting}>
            {submitting ? "Sending…" : "Send invite"}
          </button>
        </form>
      )}
      {error && <div style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 14 }}>{error}</div>}
      {tempPassword && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--teal-700)", fontWeight: 600, marginBottom: 14 }}>
          <Check size={14} strokeWidth={2.5} />
          Account created. Temp password (share this directly, no email is sent): <code>{tempPassword}</code>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty-state">No brand accounts yet.</div>
      ) : (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Brand</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((b) => (
                <tr key={b.id}>
                  <td style={{ fontWeight: 700 }}>{b.brand_name}</td>
                  <td>{b.name}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{b.email}</td>
                  <td>
                    <span className={`chip ${b.status === "active" ? "chip-instock" : "chip-out"}`}>{b.status}</span>
                  </td>
                  <td>
                    {confirmAction[b.id] ? (
                      <div style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
                        <span style={{ fontSize: 11.5, fontWeight: 600 }}>
                          {confirmAction[b.id] === "delete" ? "Delete?" : b.status === "active" ? "Suspend?" : "Reactivate?"}
                        </span>
                        <button
                          type="button"
                          onClick={() => (confirmAction[b.id] === "delete" ? deleteBrand(b.id) : toggleSuspend(b.id))}
                          disabled={busyId === b.id}
                          className="btn btn-dark btn-sm"
                          style={{ padding: "3px 8px", fontSize: 11.5 }}
                        >
                          Confirm
                        </button>
                        <button type="button" onClick={() => cancelConfirm(b.id)} className="btn btn-secondary btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => setConfirmAction((prev) => ({ ...prev, [b.id]: "suspend" }))}
                          className="btn btn-secondary btn-sm"
                          style={{ borderColor: b.status === "active" ? "var(--red)" : "var(--teal)", color: b.status === "active" ? "var(--red)" : "var(--teal)" }}
                        >
                          {b.status === "active" ? "Suspend" : "Reactivate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction((prev) => ({ ...prev, [b.id]: "delete" }))}
                          className="btn btn-secondary btn-sm"
                          aria-label={`Delete ${b.brand_name}`}
                          style={{ borderColor: "var(--red)", color: "var(--red)", padding: "6px 8px" }}
                        >
                          <Trash2 size={13} strokeWidth={2.25} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function StaffRolesPage({ staff, items: initialItems, total: initialTotal, brands: initialBrands }) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(0);
  const [inviting, setInviting] = useState(false);
  // The `inviting` state above only ever gated the form's *visibility*
  // (toggled by the "Invite staff" button) - it was never wired to the
  // submit button's disabled state, so a double-click on "Send invite"
  // fired two POST /api/admin/staff calls, creating two duplicate staff
  // accounts (only the second temp password was ever shown, since
  // setTempPassword just overwrites).
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("analyst");
  const [store, setStore] = useState(STORES[0].id);
  const [tempPassword, setTempPassword] = useState(null);
  const [error, setError] = useState(null);
  const { showToast } = useToast();

  async function fetchPage(nextPage) {
    const res = await fetch(`/api/admin/staff?limit=${PAGE_SIZE}&offset=${nextPage * PAGE_SIZE}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      setTotal(data.total);
    }
  }

  async function onPageChange(nextPage) {
    setPage(nextPage);
    await fetchPage(nextPage);
  }

  // Role changes and suspend/reactivate used to fire immediately on
  // select/click - arguably more consequential than the customer-disable
  // flow (users/[id].js), which already gets a confirm step because
  // "disabling an account is a more consequential action worth a
  // confirmation step". Keyed by staff id so each row confirms
  // independently: { [id]: { type: "role", newRole } | { type: "suspend" } }.
  const [confirmState, setConfirmState] = useState({});
  const [busyId, setBusyId] = useState(null);

  function stageRoleChange(id, newRole) {
    setConfirmState((prev) => ({ ...prev, [id]: { type: "role", newRole } }));
  }
  function stageSuspend(id) {
    setConfirmState((prev) => ({ ...prev, [id]: { type: "suspend" } }));
  }
  function cancelConfirm(id) {
    setConfirmState((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function invite(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, role, store }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail || "Couldn't invite that staff member.");
        return;
      }
      const data = await res.json();
      // Re-fetch the current page rather than appending client-side — with
      // pagination, the new row's actual position (list is sorted by name)
      // may not even be on the page currently in view.
      await fetchPage(page);
      setTempPassword(data.temp_password);
      setName("");
      setEmail("");
    } finally {
      setSubmitting(false);
    }
  }

  async function changeRole(id, newRole) {
    setBusyId(id);
    const res = await fetch(`/api/admin/staff/${id}/role`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (res.ok) {
      const updated = await res.json();
      setItems((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't change that role.", { variant: "error" });
    }
    setBusyId(null);
    cancelConfirm(id);
  }

  async function toggleSuspend(id) {
    setBusyId(id);
    const res = await fetch(`/api/admin/staff/${id}/toggle-suspend`, { method: "POST" });
    if (res.ok) {
      const updated = await res.json();
      setItems((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't update that account.", { variant: "error" });
    }
    setBusyId(null);
    cancelConfirm(id);
  }

  function stageDelete(id) {
    setConfirmState((prev) => ({ ...prev, [id]: { type: "delete" } }));
  }

  async function deleteStaff(id) {
    setBusyId(id);
    const res = await fetch(`/api/admin/staff/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((s) => s.id !== id));
      setTotal((prev) => prev - 1);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't delete that account.", { variant: "error" });
    }
    setBusyId(null);
    cancelConfirm(id);
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Staff &amp; roles | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Staff &amp; roles</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {/* Audit log used to be its own top-level nav item - who-did-what
              belongs next to who-has-access, so it's reachable from here
              instead of a separate sidebar entry. */}
          <Link href="/admin/auditlog" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--teal-700)" }}>
            View audit log →
          </Link>
          <button type="button" onClick={() => setInviting((v) => !v)} className="btn btn-primary btn-sm">
            <UserPlus size={15} strokeWidth={2.25} />
            Invite staff
          </button>
        </div>
      </div>

      {inviting && (
        <form onSubmit={invite} className="card card-pad" style={{ marginBottom: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div>
            <label className="field-label" htmlFor="invite-name">
              Full name
            </label>
            <input id="invite-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jordan Lee" required className="input" style={{ width: 160 }} />
          </div>
          <div>
            <label className="field-label" htmlFor="invite-email">
              Work email
            </label>
            <input id="invite-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@montkailash.ca" type="email" required className="input" style={{ width: 200 }} />
          </div>
          <div>
            <label className="field-label" htmlFor="invite-role">
              Role
            </label>
            <select id="invite-role" value={role} onChange={(e) => setRole(e.target.value)} className="input" style={{ width: 140 }}>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="analyst">Analyst</option>
              <option value="dispatcher">Dispatcher</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="invite-store">
              Store
            </label>
            <select id="invite-store" value={store} onChange={(e) => setStore(e.target.value)} className="input" style={{ width: 120 }}>
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.short}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-dark btn-sm" disabled={submitting}>
            {submitting ? "Sending…" : "Send invite"}
          </button>
        </form>
      )}
      {error && <div style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 14 }}>{error}</div>}
      {tempPassword && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--teal-700)", fontWeight: 600, marginBottom: 14 }}>
          <Check size={14} strokeWidth={2.5} />
          Account created. Temp password (share this directly, no email is sent): <code>{tempPassword}</code>
        </div>
      )}

      {items.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Users size={22} strokeWidth={2} />
          </div>
          No staff members found.
        </div>
      )}

      {items.length > 0 && (
      <div className="table-wrap table-wrap-scroll">
        <table className="mk-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Store</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}>
                <td style={{ fontWeight: 700 }}>{s.name}</td>
                <td style={{ color: "var(--dark-gray)" }}>{s.email}</td>
                <td>{s.store?.name || "—"}</td>
                <td>
                  {confirmState[s.id]?.type === "role" ? (
                    <div style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>→ {confirmState[s.id].newRole}?</span>
                      <button type="button" onClick={() => changeRole(s.id, confirmState[s.id].newRole)} disabled={busyId === s.id} className="btn btn-dark btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Confirm
                      </button>
                      <button type="button" onClick={() => cancelConfirm(s.id)} className="btn btn-secondary btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <select value={s.role} onChange={(e) => stageRoleChange(s.id, e.target.value)} className="input" style={{ padding: "6px 8px", fontSize: 12, width: "auto" }}>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="analyst">Analyst</option>
                      <option value="dispatcher">Dispatcher</option>
                    </select>
                  )}
                </td>
                <td>
                  <span className={`chip ${s.status === "active" ? "chip-instock" : "chip-out"}`}>{s.status}</span>
                </td>
                <td>
                  {confirmState[s.id]?.type === "suspend" ? (
                    <div style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>{s.status === "active" ? "Suspend?" : "Reactivate?"}</span>
                      <button type="button" onClick={() => toggleSuspend(s.id)} disabled={busyId === s.id} className="btn btn-dark btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Confirm
                      </button>
                      <button type="button" onClick={() => cancelConfirm(s.id)} className="btn btn-secondary btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Cancel
                      </button>
                    </div>
                  ) : confirmState[s.id]?.type === "delete" ? (
                    <div style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>Delete?</span>
                      <button type="button" onClick={() => deleteStaff(s.id)} disabled={busyId === s.id} className="btn btn-dark btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Confirm
                      </button>
                      <button type="button" onClick={() => cancelConfirm(s.id)} className="btn btn-secondary btn-sm" style={{ padding: "3px 8px", fontSize: 11.5 }}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => stageSuspend(s.id)}
                        className="btn btn-secondary btn-sm"
                        style={{ borderColor: s.status === "active" ? "var(--red)" : "var(--teal)", color: s.status === "active" ? "var(--red)" : "var(--teal)" }}
                      >
                        {s.status === "active" ? "Suspend" : "Reactivate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => stageDelete(s.id)}
                        className="btn btn-secondary btn-sm"
                        aria-label={`Delete ${s.name}`}
                        style={{ borderColor: "var(--red)", color: "var(--red)", padding: "6px 8px" }}
                      >
                        <Trash2 size={13} strokeWidth={2.25} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <TablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={onPageChange} />
      <p style={{ fontSize: 11.5, color: "var(--muted-gray)", marginTop: 14 }}>
        Changing your own role updates your access immediately. Try it to see the nav update in real time.
      </p>

      <BrandAccountsPanel initialItems={initialBrands} />
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "staffroles");
  if (guard.redirect) return guard;

  const [data, brandData] = await Promise.all([
    getAdminJson(`/admin/staff?limit=${PAGE_SIZE}&offset=0`, req),
    getAdminJson(`/admin/brands?limit=200&offset=0`, req),
  ]);
  return {
    props: {
      staff: guard.staff,
      items: data?.items ?? [],
      total: data?.total ?? 0,
      brands: brandData?.items ?? [],
    },
  };
}
