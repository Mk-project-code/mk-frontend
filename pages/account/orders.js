import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Package, Truck } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getOrders, getRewards } from "@/lib/accountData";
import { getStoredStore } from "@/lib/stores";
import { useToast } from "@/lib/ToastContext";
import EmptyState from "@/components/EmptyState";
import { formatCurrency, formatDate } from "@/lib/utils";
import { orderStatusChip } from "@/lib/statusChips";

// Matches MontKailash.dc.html's isHistory block (lines ~1039-1076): an
// expandable order list with reorder + a toast on receipt "download"
// (there's no real receipt file to generate, so that action is a no-op
// with an honest label rather than faking a PDF).

export default function OrdersPage({ orders, pointsBalance, pointsValue }) {
  const [expanded, setExpanded] = useState(null);
  // Order id currently mid-reorder, or null - without this a double-click
  // could add an order's items to the cart twice.
  const [reorderingId, setReorderingId] = useState(null);
  const { showToast } = useToast();

  async function reorder(orderId) {
    const store = getStoredStore();
    setReorderingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/reorder`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ store: store.id }),
      });
      if (!res.ok) {
        // Was `throw new Error("Reorder failed")` - always the same
        // generic message even though the backend proxy passes through a
        // real, specific `detail` (e.g. everything in this order is
        // discontinued), same pattern already used correctly everywhere
        // else in this app (rewards.js's redeem, settings.js, etc.).
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Reorder failed");
      }
      showToast("Available items added to your cart");
    } catch (err) {
      showToast(err.message || "Couldn't reorder right now. Please try again.", { variant: "error" });
    } finally {
      setReorderingId(null);
    }
  }

  return (
    <>
      <Head>
        <title>Orders &amp; Receipts | MontKailash</title>
      </Head>
      <Navbar title="Orders & Receipts" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 23, margin: "0 0 6px", color: "var(--deep-navy)" }}>Orders &amp; Receipts</h1>
          <div style={{ fontSize: 13, color: "var(--dark-gray)", marginBottom: 20 }}>
            Points earned: {pointsBalance} pts (≈ ${pointsValue})
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {orders.map((o) => (
              <div key={o.id} className="card" style={{ padding: 16 }}>
                <button
                  type="button"
                  aria-expanded={expanded === o.id}
                  onClick={() => setExpanded(expanded === o.id ? null : o.id)}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", width: "100%", textAlign: "left", background: "none", border: "none", padding: 0, font: "inherit", color: "inherit" }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                    {o.items[0]?.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- catalogue-hosted URL, not a local/optimizable asset
                      <img
                        src={o.items[0].image_url}
                        alt=""
                        style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--light-gray)", flex: "none" }}
                      />
                    ) : (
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
                        <Package size={16} strokeWidth={2.25} />
                      </div>
                    )}
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {o.order_number} · {formatDate(o.placed_at)}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                        {o.items.length} item{o.items.length === 1 ? "" : "s"} · {o.fulfilment === "delivery" ? "Delivery" : "Pickup"}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 14, fontWeight: 800 }}>{formatCurrency(o.total)}</div>
                    <span className={`chip ${orderStatusChip(o.status)}`} style={{ marginTop: 4 }}>
                      {o.status_label}
                    </span>
                  </div>
                </button>
                {expanded === o.id && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--hairline)" }}>
                    {o.items.map((it, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, padding: "4px 0" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {it.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element -- catalogue-hosted URL, not a local/optimizable asset
                            <img
                              src={it.image_url}
                              alt=""
                              style={{ width: 28, height: 28, borderRadius: "var(--radius-xs)", objectFit: "cover", border: "1px solid var(--light-gray)", flex: "none" }}
                            />
                          ) : (
                            <div style={{ width: 28, height: 28, borderRadius: "var(--radius-xs)", background: "var(--cream)", flex: "none" }} />
                          )}
                          {it.product_name} ×{it.qty}
                        </span>
                        <span>{formatCurrency(it.line_total)}</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                      <button type="button" onClick={() => reorder(o.id)} disabled={reorderingId === o.id} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                        {reorderingId === o.id ? "Reordering…" : "Reorder available items"}
                      </button>
                      <Link href={`/account/orders/${o.id}/track`} className="btn btn-secondary btn-sm" style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                        <Truck size={13} strokeWidth={2.25} />
                        Track order
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {orders.length === 0 && (
              <EmptyState
                icon={Package}
                title="No orders yet"
                description="Your placed orders and receipts will show up here."
                actionHref="/products"
                actionLabel="Start shopping"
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
  // Was rendering a "Sign in to see your orders" page for guests - bottom
  // nav bar linked straight here, so a guest tapping it got a dead end
  // instead of a path to actually sign in, same gap checkout.js already
  // solves this way for its own flow.
  if (!user) {
    return { redirect: { destination: "/account/login?returnTo=/account/orders", permanent: false } };
  }

  const [orders, rewards] = await Promise.all([getOrders(req), getRewards(req)]);

  return {
    props: {
      orders: orders?.items ?? [],
      pointsBalance: rewards?.points_balance ?? 0,
      pointsValue: rewards?.points_value ?? "0",
    },
  };
}
