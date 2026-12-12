import Head from "next/head";
import { useState } from "react";
import { Bell, CheckCircle2, XCircle, ShieldOff, ShieldCheck, X } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";
import { useToast } from "@/lib/ToastContext";
import { formatDateTime } from "@/lib/utils";

// Full history behind BrandShell's own bell (components/BrandNotificationBell.js).
// Every row here was written by mk-backend's routers/brand_notifications.py's
// notify_brand() from a real event (an edit approved/rejected, the account
// suspended/reactivated) - never a synthetic feed.

const TYPE_ICON = {
  edit_approved: CheckCircle2,
  edit_rejected: XCircle,
  account_suspended: ShieldOff,
  account_reactivated: ShieldCheck,
};

export default function BrandNotificationsPage({ brand, notifications: initial }) {
  const [items, setItems] = useState(initial);
  const { showToast } = useToast();

  const unreadCount = items.filter((n) => !n.read_at).length;

  async function markRead(id) {
    const res = await fetch(`/api/brand/notifications/${id}/read`, { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark that as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setItems(data.items);
  }

  async function markAllRead() {
    const res = await fetch("/api/brand/notifications/read-all", { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark all as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setItems(data.items);
  }

  async function deleteNotification(id, e) {
    e.stopPropagation();
    const res = await fetch(`/api/brand/notifications/${id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Couldn't delete that notification.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setItems(data.items);
  }

  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Notifications | MontKailash brand portal</title>
      </Head>
      <div className="card" style={{ padding: 20, marginBottom: 18, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Notifications</h1>
        {unreadCount > 0 && (
          <button type="button" onClick={markAllRead} className="btn btn-secondary btn-sm">
            Mark all as read
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 560 }}>
        {items.map((n) => {
          const Icon = TYPE_ICON[n.type] || Bell;
          const unread = !n.read_at;
          return (
            <div
              key={n.id}
              className="card"
              style={{ padding: 14, display: "flex", alignItems: "flex-start", gap: 12, background: unread ? "var(--teal-tint)" : "#fff" }}
            >
              <div
                role={unread ? "button" : undefined}
                tabIndex={unread ? 0 : undefined}
                onClick={() => unread && markRead(n.id)}
                onKeyDown={(e) => unread && (e.key === "Enter" || e.key === " ") && markRead(n.id)}
                style={{ display: "flex", alignItems: "flex-start", gap: 12, flex: 1, minWidth: 0, cursor: unread ? "pointer" : "default" }}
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
                {unread && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--route-blue)", flex: "none", marginTop: 4 }} />}
              </div>
              <button
                type="button"
                onClick={(e) => deleteNotification(n.id, e)}
                aria-label="Delete notification"
                style={{ background: "transparent", border: "none", cursor: "pointer", padding: 4, color: "var(--muted-gray)", flex: "none" }}
              >
                <X size={14} strokeWidth={2.25} />
              </button>
            </div>
          );
        })}
        {items.length === 0 && (
          <EmptyState
            icon={Bell}
            title="Nothing yet"
            description="Edit approvals/rejections and account status changes will show up here."
          />
        )}
      </div>
    </BrandShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;
  const data = await getBrandJson("/brand/notifications", req);
  return { props: { brand: guard.brand, notifications: data?.items ?? [] } };
}
