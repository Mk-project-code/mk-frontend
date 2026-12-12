import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useToast } from "@/lib/ToastContext";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/utils";

// Mirrors components/NotificationBell.js (the customer-facing bell)
// exactly, scoped to the brand portal's own GET /brand/notifications
// (see mk-backend's routers/brand_notifications.py) - every row comes
// from a real event (an edit approved/rejected, the account suspended/
// reactivated), never a synthetic feed.
const NOTIF_PREVIEW_LIMIT = 5;

export default function BrandNotificationBell() {
  const router = useRouter();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetch("/api/brand/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) {
          showToast("Couldn't load notifications.", { variant: "error" });
          return;
        }
        setNotifications(data.items.slice(0, NOTIF_PREVIEW_LIMIT));
        setUnreadCount(data.unread_count);
      })
      .catch(() => showToast("Couldn't load notifications.", { variant: "error" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markRead(id) {
    const res = await fetch(`/api/brand/notifications/${id}/read`, { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark that as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setNotifications(data.items.slice(0, NOTIF_PREVIEW_LIMIT));
    setUnreadCount(data.unread_count);
  }

  async function markAllRead(e) {
    e.stopPropagation();
    const res = await fetch("/api/brand/notifications/read-all", { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark all as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setNotifications(data.items.slice(0, NOTIF_PREVIEW_LIMIT));
    setUnreadCount(data.unread_count);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="icon-btn" aria-label="Notifications" style={{ color: "#fff" }}>
        <Bell size={19} strokeWidth={2} />
        {unreadCount > 0 && <span className="icon-badge">{unreadCount}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" style={{ width: 280 }}>
        <DropdownMenuGroup>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 11, fontWeight: 600, color: "var(--teal-700)", padding: "0 8px" }}
              >
                Mark all read
              </button>
            )}
          </div>
          <DropdownMenuSeparator />
          {notifications.length === 0 && (
            <div style={{ padding: "10px 8px", fontSize: 12.5, color: "var(--dark-gray)" }}>Nothing yet.</div>
          )}
          {notifications.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => (n.read_at ? router.push("/brand/notifications") : markRead(n.id))}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: n.read_at ? 500 : 700, fontSize: 12.5, color: "var(--charcoal)" }}>{n.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--dark-gray)", whiteSpace: "normal" }}>{n.body}</div>
                <div style={{ fontSize: 10.5, color: "var(--muted-gray)", marginTop: 2 }}>{formatDateTime(n.created_at)}</div>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/brand/notifications")}>View all</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
