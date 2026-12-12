import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Search, UserCircle } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import GoogleGIcon from "@/components/GoogleGIcon";
import TablePagination from "@/components/admin/TablePagination";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { formatDate } from "@/lib/utils";
import { useDebouncedFetch } from "@/lib/useDebouncedFetch";

// New admin tab: customer (account) management - previously there was no
// admin visibility into customers at all, only staff (see staffroles.js).
// Same list/search/table pattern as that page, but read-mostly (status
// toggle lives on the detail page, not inline here, since disabling an
// account is a more consequential action worth a confirmation step).

const PAGE_SIZE = 50;

export default function AdminUsersPage({ staff, items: initialItems, total: initialTotal }) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const debouncedFetch = useDebouncedFetch();

  async function fetchPage(value, nextPage, isCurrent = () => true) {
    const params = new URLSearchParams({ q: value, limit: String(PAGE_SIZE), offset: String(nextPage * PAGE_SIZE) });
    const res = await fetch(`/api/admin/users?${params.toString()}`);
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
    debouncedFetch((isCurrent) => fetchPage(value, 0, isCurrent));
  }

  async function onPageChange(nextPage) {
    setPage(nextPage);
    await fetchPage(filter, nextPage);
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Customers | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Customers</h1>
      <div className="mk-search" style={{ maxWidth: 400, background: "#fff", marginBottom: 16 }}>
        <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
        <input value={filter} onChange={(e) => onFilterChange(e.target.value)} placeholder="Search by name or email…" />
      </div>

      {items.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <UserCircle size={22} strokeWidth={2} />
          </div>
          No matching customers.
        </div>
      )}

      {items.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th className="num-cell">Orders</th>
                <th className="num-cell">Points</th>
                <th className="num-cell">Wishlist</th>
                <th>Status</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 700 }}>
                    <Link href={`/admin/users/${u.id}`} style={{ color: "inherit", display: "inline-flex", alignItems: "center", gap: 6 }}>
                      {u.name}
                      {/* No extra column just for this - a small inline mark
                          next to the name keeps the already-wide table
                          (7 columns) from growing another one for a fact
                          only occasionally relevant. */}
                      {u.signed_in_with_google && (
                        <span title="Signed in with Google" style={{ display: "inline-flex" }}>
                          <GoogleGIcon size={13} />
                        </span>
                      )}
                    </Link>
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{u.email}</td>
                  <td className="num-cell">{u.order_count}</td>
                  <td className="num-cell">{u.points_balance.toLocaleString()}</td>
                  <td className="num-cell">{u.wishlist_count}</td>
                  <td>
                    <span className={`chip ${u.status === "active" ? "chip-success" : "chip-danger"}`}>{u.status}</span>
                  </td>
                  <td style={{ color: "var(--muted-gray)" }}>{u.created_at ? formatDate(u.created_at) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <TablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={onPageChange} />
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "users");
  if (guard.redirect) return guard;

  const data = await getAdminJson(`/admin/users?limit=${PAGE_SIZE}&offset=0`, req);
  return { props: { staff: guard.staff, items: data?.items ?? [], total: data?.total ?? 0 } };
}
