import Head from "next/head";
import Link from "next/link";
import { ArrowLeft, Package, Clock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/accountData";
import { formatCurrency, formatDateTime } from "@/lib/utils";

// Matches OrderTrackingPage.dc.html. Left out on purpose: the decorative
// delivery-route SVG map (no real dispatch/geolocation data drives it -
// see the conversion plan's note on delivery_eta/delivery_driver being
// display-only fields nothing populates yet).

export default function TrackOrderPage({ order }) {
  return (
    <>
      <Head>
        <title>{order ? `Track ${order.order_number}` : "Track order"} | MontKailash</title>
      </Head>
      <Navbar title={order ? `Track ${order.order_number}` : "Track order"} />
      <main id="main-content" style={{ maxWidth: 720, margin: "0 auto", padding: "24px 24px 70px" }}>
        <Link
          href="/account/orders"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--dark-gray)", marginBottom: 14 }}
        >
          <ArrowLeft size={14} strokeWidth={2.25} />
          Back to orders
        </Link>

        {order ? (
          <div className="card card-pad" style={{ boxShadow: "var(--shadow-sm)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 4 }}>
              <h1 style={{ fontSize: 20, margin: 0, color: "var(--deep-navy)" }}>{order.order_number}</h1>
              <span className="chip chip-instock">{order.status_label}</span>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--dark-gray)", marginBottom: 20 }}>
              {formatDateTime(order.placed_at)} · {order.items.length} item{order.items.length === 1 ? "" : "s"} · {formatCurrency(order.total)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", marginBottom: 22 }}>
              {order.timeline.map((step, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "8px 0" }}>
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      flex: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 700,
                      background: step.bg,
                      color: step.fg,
                    }}
                  >
                    {step.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{step.label}</div>
                    <div style={{ fontSize: 11.5, color: "var(--dark-gray)" }}>{step.state_label}</div>
                  </div>
                </div>
              ))}
            </div>

            {order.fulfilment === "delivery" && order.delivery_eta && (
              <>
                <div className="divider" style={{ margin: "0 0 14px" }} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--dark-gray)" }}>
                    <Clock size={14} strokeWidth={2.25} />
                    Estimated arrival
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--deep-navy)" }}>{order.delivery_eta}</div>
                </div>
              </>
            )}
            {order.fulfilment === "pickup" && order.fulfilment_slot && (
              <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>{order.fulfilment_slot}</div>
            )}

            <div style={{ fontSize: 11.5, color: "var(--muted-gray)", marginTop: 18 }}>
              Estimated · status refreshed a few minutes ago.
            </div>
          </div>
        ) : (
          <div className="empty-state card">
            <div className="empty-state-icon">
              <Package size={22} strokeWidth={2} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: "var(--charcoal)" }}>No order to track right now</div>
            <p style={{ fontSize: 13, margin: 0 }}>Once you place an order, its live status will show up here.</p>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req, params }) {
  const user = await getCurrentUser(req);
  if (!user) return { props: { order: null } };
  const order = await getOrder(req, params.id);
  return { props: { order } };
}
