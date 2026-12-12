import Head from "next/head";
import { useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getWatches } from "@/lib/accountData";
import { useToast } from "@/lib/ToastContext";
import EmptyState from "@/components/EmptyState";
import { formatCurrency } from "@/lib/utils";

// Matches MontKailash.dc.html's isWatches block (lines ~1082-1112). The
// "+ New watch" dialog (a <select> of every product) isn't practical at
// this catalogue's size (18k+ products) - watches are created from a
// product page's "Watch price" link instead (see products/[id].js), so
// this page is list + delete only.

export default function WatchesPage({ user, watches: initialWatches }) {
  const [watches, setWatches] = useState(initialWatches);
  const [deletingId, setDeletingId] = useState(null);
  const { showToast } = useToast();

  async function remove(watchId) {
    setDeletingId(watchId);
    try {
      const res = await fetch(`/api/watches/${watchId}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        setWatches(data.items);
      } else {
        showToast("Couldn't remove that watch. Please try again.", { variant: "error" });
      }
    } finally {
      setDeletingId(null);
    }
  }

  if (!user) {
    return (
      <>
        <Navbar title="Saved & Alerts" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your watches.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Saved &amp; Alerts | MontKailash</title>
      </Head>
      <Navbar title="Saved & Alerts" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 23, margin: "0 0 20px", color: "var(--deep-navy)" }}>Saved &amp; Alerts</h1>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {watches.map((w) => (
              <div key={w.id} className="card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: "var(--amber-bg)",
                      color: "var(--amber)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <Bell size={16} strokeWidth={2.25} />
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{w.product.product_name}</div>
                    <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                      {w.threshold != null ? `Alert ≤ ${formatCurrency(w.threshold)}` : "Notify on restock or price change"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => remove(w.id)}
                  disabled={deletingId === w.id}
                  className="btn-ghost"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "none", background: "transparent", cursor: deletingId === w.id ? "default" : "pointer", color: "var(--red)", fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: "var(--radius-xs)" }}
                >
                  <Trash2 size={13} strokeWidth={2.25} />
                  {deletingId === w.id ? "Deleting…" : "Delete"}
                </button>
              </div>
            ))}
            {watches.length === 0 && (
              <EmptyState
                icon={Bell}
                title="No watches yet"
                description="Add one from any product page to get notified on a restock or price drop."
                actionHref="/products"
                actionLabel="Browse products"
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
  if (!user) return { props: { user: null, watches: [] } };
  const watches = await getWatches(req);
  return { props: { user, watches: watches?.items ?? [] } };
}
