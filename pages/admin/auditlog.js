import Head from "next/head";
import { useState } from "react";
import { Search, ScrollText, ShieldAlert } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import TablePagination from "@/components/admin/TablePagination";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useDebouncedFetch } from "@/lib/useDebouncedFetch";

// Matches AdminAuditLog.dc.html: a filter input + Time/Actor/Action/Target
// table, plus a second "Login activity" section (every sign-in attempt,
// success or failure, with IP/device - see mk-backend's LoginEvent model)
// added alongside the JWT auth overhaul.

const PAGE_SIZE = 50;

export default function AuditLogPage({
  staff,
  items: initialItems,
  total: initialTotal,
  loginEvents: initialLoginEvents,
  loginTotal: initialLoginTotal,
}) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);

  const [loginEvents, setLoginEvents] = useState(initialLoginEvents);
  const [loginTotal, setLoginTotal] = useState(initialLoginTotal);
  const [loginFilter, setLoginFilter] = useState("");
  const [actorType, setActorType] = useState("");
  const [loginPage, setLoginPage] = useState(0);
  const debouncedAuditFetch = useDebouncedFetch();
  const debouncedLoginFetch = useDebouncedFetch();

  async function fetchAuditPage(value, nextPage, isCurrent = () => true) {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(nextPage * PAGE_SIZE) });
    if (value) params.set("q", value);
    const res = await fetch(`/api/admin/audit-log?${params.toString()}`);
    if (res.ok && isCurrent()) {
      const data = await res.json();
      setItems(data.items);
      setTotal(data.total);
    }
  }

  function onFilterChange(value) {
    setFilter(value);
    setPage(0);
    // Debounced - previously fired a request on every keystroke.
    debouncedAuditFetch((isCurrent) => fetchAuditPage(value, 0, isCurrent));
  }

  async function onAuditPageChange(nextPage) {
    setPage(nextPage);
    await fetchAuditPage(filter, nextPage);
  }

  async function refreshLoginEvents(nextFilter = loginFilter, nextActorType = actorType, nextPage = 0, isCurrent = () => true) {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(nextPage * PAGE_SIZE) });
    if (nextFilter) params.set("q", nextFilter);
    if (nextActorType) params.set("actor_type", nextActorType);
    setLoginPage(nextPage);
    const res = await fetch(`/api/admin/login-events?${params.toString()}`);
    if (res.ok && isCurrent()) {
      const data = await res.json();
      setLoginEvents(data.items);
      setLoginTotal(data.total);
    }
  }

  // Debounced wrapper for the login-activity email filter (typing) -
  // previously fired a request on every keystroke. The account-type
  // <select> below still calls refreshLoginEvents directly, undebounced -
  // a discrete choice, not typing, so there's nothing to debounce there.
  function onLoginFilterChange(value) {
    setLoginFilter(value);
    debouncedLoginFetch((isCurrent) => refreshLoginEvents(value, actorType, 0, isCurrent));
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Audit log | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Audit log</h1>
      <div className="mk-search" style={{ maxWidth: 400, background: "#fff", marginBottom: 16 }}>
        <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
        <label htmlFor="auditlog-filter" className="skip-link">
          Filter by actor, action, or target
        </label>
        <input id="auditlog-filter" value={filter} onChange={(e) => onFilterChange(e.target.value)} placeholder="Filter by actor, action, or target…" />
      </div>

      {items.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <ScrollText size={22} strokeWidth={2} />
          </div>
          No matching audit entries.
        </div>
      )}

      {items.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id}>
                  <td style={{ color: "var(--muted-gray)" }}>{new Date(e.created_at).toLocaleString()}</td>
                  <td style={{ fontWeight: 600 }}>{e.actor}</td>
                  <td>{e.action}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{e.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <TablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={onAuditPageChange} />

      <h2 style={{ fontSize: 18, fontWeight: 800, margin: "36px 0 6px" }}>Login activity</h2>
      <p style={{ fontSize: 13, color: "var(--muted-gray)", margin: "0 0 16px" }}>
        Every sign-in attempt, customer or staff, successful or not, with IP address and device, for security review.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <div className="mk-search" style={{ maxWidth: 340, background: "#fff" }}>
          <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
          <label htmlFor="login-events-filter" className="skip-link">
            Filter login activity by email
          </label>
          <input
            id="login-events-filter"
            value={loginFilter}
            onChange={(e) => onLoginFilterChange(e.target.value)}
            placeholder="Filter by email…"
          />
        </div>
        <select
          className="input"
          style={{ maxWidth: 160 }}
          value={actorType}
          onChange={(e) => {
            setActorType(e.target.value);
            refreshLoginEvents(loginFilter, e.target.value);
          }}
        >
          <option value="">All accounts</option>
          <option value="customer">Customers</option>
          <option value="staff">Staff</option>
        </select>
      </div>

      {loginEvents.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <ShieldAlert size={22} strokeWidth={2} />
          </div>
          No matching login activity.
        </div>
      )}

      {loginEvents.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Account</th>
                <th>Type</th>
                <th>Result</th>
                <th>IP address</th>
                <th>Device</th>
              </tr>
            </thead>
            <tbody>
              {loginEvents.map((e) => (
                <tr key={e.id}>
                  <td style={{ color: "var(--muted-gray)" }}>{new Date(e.created_at).toLocaleString()}</td>
                  <td style={{ fontWeight: 600 }}>{e.email}</td>
                  <td style={{ textTransform: "capitalize" }}>{e.actor_type}</td>
                  <td>
                    {e.success ? (
                      <span className="chip chip-success">Success</span>
                    ) : (
                      <span className="chip chip-danger" title={e.failure_reason || ""}>
                        Failed
                      </span>
                    )}
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{e.ip_address || "—"}</td>
                  <td style={{ color: "var(--dark-gray)", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={e.user_agent || ""}>
                    {e.user_agent || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <TablePagination
        page={loginPage}
        pageSize={PAGE_SIZE}
        total={loginTotal}
        onPageChange={(nextPage) => refreshLoginEvents(loginFilter, actorType, nextPage)}
      />
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "auditlog");
  if (guard.redirect) return guard;

  const [auditData, loginData] = await Promise.all([
    getAdminJson(`/admin/audit-log?limit=${PAGE_SIZE}&offset=0`, req),
    getAdminJson(`/admin/login-events?limit=${PAGE_SIZE}&offset=0`, req),
  ]);
  return {
    props: {
      staff: guard.staff,
      items: auditData?.items ?? [],
      total: auditData?.total ?? 0,
      loginEvents: loginData?.items ?? [],
      loginTotal: loginData?.total ?? 0,
    },
  };
}
