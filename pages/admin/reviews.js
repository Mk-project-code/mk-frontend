import Head from "next/head";
import { useState } from "react";
import { Star, FileWarning } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Staff moderation queue for verified-purchase product reviews (see
// mk-backend's app/routers/admin_reviews.py) - same card/runAction shape
// as pages/admin/claims.js. No resolution-notes prompt here (unlike
// claims) - approve/reject is a plain binary call, nothing to record.

function Stars({ rating }) {
  return (
    <span style={{ display: "inline-flex", gap: 1, verticalAlign: "middle" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={13} fill={n <= rating ? "var(--amber)" : "none"} color="var(--amber)" />
      ))}
    </span>
  );
}

export default function AdminReviewsPage({ staff, items: initialItems }) {
  const [items, setItems] = useState(initialItems);
  const { showToast } = useToast();

  async function runAction(id, path, failMessage) {
    const res = await fetch(`/api/admin/reviews/${id}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      setItems((prev) => prev.filter((r) => r.id !== id));
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || failMessage, { variant: "error" });
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Reviews | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Reviews</h1>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((r) => (
          <div key={r.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                <Stars rating={r.rating} />
                {r.product_name}
              </div>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                {r.customer_name} · Order {r.order_number}
              </div>
              {r.title && <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{r.title}</div>}
              <div style={{ fontSize: 13, color: "var(--dark-gray)", marginTop: 4, maxWidth: 480 }}>{r.body}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <button onClick={() => runAction(r.id, "reject", "Couldn't reject that review.")} className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
                Reject
              </button>
              <button onClick={() => runAction(r.id, "approve", "Couldn't approve that review.")} className="btn btn-primary btn-sm">
                Approve
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <FileWarning size={22} strokeWidth={2} />
            </div>
            No reviews pending.
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "reviews");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/reviews?status=pending", req);
  return {
    props: {
      staff: guard.staff,
      items: data?.items ?? [],
    },
  };
}
