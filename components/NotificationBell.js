import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/lib/ToastContext";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/utils";

// The one real notification bell, shared by Navbar.js (site-wide header)
// and account/DashboardHeader.js (/account + the signed-in homepage) so
// both behave identically instead of Navbar's copy being a dead "coming
// soon" link while DashboardHeader's copy actually worked. Fetches
// mk-backend's real GET /notifications (see lib/accountData.js /
// routers/notifications.py) - every row comes from a real mutation (an
// order placed, a delivery status advanced, points earned/redeemed, a
// watched product hitting its price/restocking), never a synthetic feed.
const NOTIF_PREVIEW_LIMIT = 5;

export default function NotificationBell() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    fetch("/api/notifications")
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
  }, [user]);

  async function markRead(id) {
    const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    if (!res.ok) {
      showToast("Couldn't mark that as read.", { variant: "error" });
      return;
    }
    const data = await res.json();
    setNotifications(data.items.slice(0, NOTIF_PREVIEW_LIMIT));
    setUnreadCount(data.unread_count);
  }

  // Signed-out visitors get the same plain link every other account icon
  // (Wishlist, Cart) uses - the notifications page itself renders an empty
  // state rather than hard-redirecting, so there's nothing to fetch here.
  if (!user) {
    return (
      <Tooltip>
        <TooltipTrigger render={<Link href="/account/notifications" />} className="icon-btn" aria-label="Notifications" style={{ color: "var(--muted-gray)" }}>
          <Bell size={19} strokeWidth={2} />
        </TooltipTrigger>
        <TooltipContent>Notifications</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="icon-btn" aria-label="Notifications" style={{ color: "var(--muted-gray)" }}>
        <Bell size={19} strokeWidth={2} />
        {unreadCount > 0 && <span className="icon-badge">{unreadCount}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" style={{ width: 280 }}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Notifications</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {notifications.length === 0 && (
            <div style={{ padding: "10px 8px", fontSize: 12.5, color: "var(--dark-gray)" }}>Nothing yet.</div>
          )}
          {notifications.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => (n.read_at ? router.push("/account/notifications") : markRead(n.id))}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: n.read_at ? 500 : 700, fontSize: 12.5, color: "var(--charcoal)" }}>{n.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--dark-gray)", whiteSpace: "normal" }}>{n.body}</div>
                <div style={{ fontSize: 10.5, color: "var(--muted-gray)", marginTop: 2 }}>{formatDateTime(n.created_at)}</div>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/account/notifications")}>View all</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
