import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldOff, ShieldCheck } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import GoogleGIcon from "@/components/GoogleGIcon";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { orderStatusChip } from "@/lib/statusChips";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function AdminUserDetailPage({ staff, customer: initialCustomer }) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggleStatus() {
    setBusy(true);
    const nextStatus = customer.status === "active" ? "disabled" : "active";
    const res = await fetch(`/api/admin/users/${customer.id}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) setCustomer(await res.json());
    setBusy(false);
    setConfirming(false);
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>{customer.name} | MontKailash Admin</title>
      </Head>
      <Link href="/admin/users" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--teal-700)", marginBottom: 16 }}>
        <ArrowLeft size={14} strokeWidth={2.5} />
        Back to customers
      </Link>

      <div className="section-heading" style={{ marginBottom: 18, alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>{customer.name}</h1>
          <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>{customer.email}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {customer.signed_in_with_google && (
            <span
              className="chip"
              style={{ background: "#fff", border: "1px solid var(--light-gray)", color: "var(--charcoal)", gap: 6 }}
              title="This customer has linked Google Sign-In"
            >
              <GoogleGIcon size={14} />
              Google
            </span>
          )}
          <span className={`chip ${customer.status === "active" ? "chip-success" : "chip-danger"}`}>{customer.status}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 24 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">Orders</div>
          <div className="stat-tile-value">{customer.order_count}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Points balance</div>
          <div className="stat-tile-value">{customer.points_balance.toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Wishlist items</div>
          <div className="stat-tile-value">{customer.wishlist_count}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Joined</div>
          <div className="stat-tile-value" style={{ fontSize: 15 }}>
            {customer.created_at ? formatDate(customer.created_at) : "—"}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 10px" }}>Recent orders</h2>
      {customer.recent_orders.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--muted-gray)", marginBottom: 24 }}>No orders yet.</p>
      ) : (
        <div className="table-wrap table-wrap-scroll" style={{ marginBottom: 24 }}>
          <table className="mk-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th className="num-cell">Total</th>
                <th>Placed</th>
              </tr>
            </thead>
            <tbody>
              {customer.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td style={{ fontWeight: 700 }}>{o.order_number}</td>
                  <td>
                    <span className={`chip ${orderStatusChip(o.status)}`} style={{ textTransform: "capitalize" }}>
                      {o.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="num-cell">{formatCurrency(o.total)}</td>
                  <td style={{ color: "var(--muted-gray)" }}>{formatDate(o.placed_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card card-pad" style={{ maxWidth: 480 }}>
        <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 6px" }}>Account access</h2>
        <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 14px" }}>
          {customer.status === "active"
            ? "This account can currently sign in and place orders. Disabling it blocks sign-in immediately, without affecting past orders."
            : "This account is disabled and cannot sign in until reactivated."}
        </p>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="btn btn-secondary btn-sm"
            style={{
              borderColor: customer.status === "active" ? "var(--red)" : "var(--teal)",
              color: customer.status === "active" ? "var(--red)" : "var(--teal)",
            }}
          >
            {customer.status === "active" ? <ShieldOff size={14} strokeWidth={2.25} /> : <ShieldCheck size={14} strokeWidth={2.25} />}
            {customer.status === "active" ? "Disable account" : "Reactivate account"}
          </button>
        ) : (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 12.5, fontWeight: 600 }}>
              {customer.status === "active" ? "Disable this customer's account?" : "Reactivate this customer's account?"}
            </span>
            <button type="button" onClick={toggleStatus} disabled={busy} className="btn btn-dark btn-sm">
              Confirm
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req, params }) {
  const guard = await requireStaffForTab(req, "users");
  if (guard.redirect) return guard;

  const customer = await getAdminJson(`/admin/users/${params.id}`, req);
  if (!customer) return { notFound: true };
  return { props: { staff: guard.staff, customer } };
}
