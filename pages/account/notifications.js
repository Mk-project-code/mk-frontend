import Head from "next/head";
import { useState } from "react";
import { Bell, Package, Gift, Tag, PackageCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getNotifications } from "@/lib/accountData";
import EmptyState from "@/components/EmptyState";
import { useToast } from "@/lib/ToastContext";
import { formatDateTime } from "@/lib/utils";

// Full history behind the header bell (components/account/DashboardHeader.js).
// Every row here was written by mk-backend/app/routers/notifications.py's
// notify() from a real mutation (an order placed, a delivery status
// advanced, points earned/redeemed, a watched product hitting its price/
// restocking) - never a synthetic feed.

const TYPE_ICON = {
  order_placed: Package,
  order_update: PackageCheck,
  points_earned: Gift,
  points_redeemed: Gift,
  price_alert: Tag,
  restock: Tag,
};

export default function NotificationsPage({ user, notifications: initial }) {
  const [items, setItems] = useState(initial);
  const { showToast } = useToast();

  async function markRead(id) {
    const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark that as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setItems(data.items);
  }

  if (!user) {
    return (
      <>
        <Navbar title="Notifications" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your notifications.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Notifications | MontKailash</title>
      </Head>
      <Navbar title="Notifications" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 560 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 18px", color: "var(--deep-navy)" }}>Notifications</h1>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {items.map((n) => {
              const Icon = TYPE_ICON[n.type] || Bell;
              const unread = !n.read_at;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => unread && markRead(n.id)}
                  className="card"
                  style={{
                    padding: 14,
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    textAlign: "left",
                    border: "none",
                    cursor: unread ? "pointer" : "default",
                    background: unread ? "var(--teal-tint)" : "#fff",
                  }}
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      background: "var(--teal-tint)",
                      color: "var(--teal-700)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <Icon size={15} strokeWidth={2.25} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--charcoal)" }}>{n.title}</div>
                    <div style={{ fontSize: 12.5, color: "var(--dark-gray)", marginTop: 2 }}>{n.body}</div>
                    <div style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 4 }}>{formatDateTime(n.created_at)}</div>
                  </div>
                  {unread && (
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--route-blue)", flex: "none", marginTop: 4 }} />
                  )}
                </button>
              );
            })}
            {items.length === 0 && (
              <EmptyState
                icon={Bell}
                title="Nothing yet"
                description="Order updates, points activity, and price alerts on products you're watching will show up here."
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
  if (!user) return { props: { user: null, notifications: [] } };
  const notifications = await getNotifications(req);
  return { props: { user, notifications: notifications?.items ?? [] } };
}
