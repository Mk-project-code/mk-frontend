import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import { ShoppingBag, Minus, Plus, X } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart } from "@/lib/CartContext";
import { getStoredStore } from "@/lib/stores";
import EmptyState from "@/components/EmptyState";
import ProductImage from "@/components/ProductImage";
import { formatCurrency } from "@/lib/utils";

// Matches MontKailash.dc.html's isCart block (lines ~624-673) exactly:
// colored-initial line items with qty stepper, subtotal/tax/total summary,
// and an empty state. The accessory upsell card (showAccessory/
// cartAccessory) and points-application checkbox aren't wired yet - they
// need the rewards backend (see conversion plan) - so are left out rather
// than faked.

// Exported so checkout.js's review step can reuse the exact same rate
// instead of a second, drift-risking hardcoded copy.
export const TAX_RATE = 0.13; // Ontario HST - matches cartTax = afterPoints*0.13 in the source. Server recomputes authoritatively at checkout.

export default function CartPage() {
  const router = useRouter();
  const { cart, loading, error, updateItem, removeItem } = useCart();
  const store = getStoredStore();
  // Ids currently mid-request - inc/dec/remove read/set this per line so
  // rapid clicks on the same line's stepper can't fire overlapping requests
  // that each read the same stale line.qty from this render's closure (the
  // last response to land would otherwise silently win over the others).
  const [busyIds, setBusyIds] = useState(() => new Set());

  async function withBusy(productId, action) {
    setBusyIds((prev) => new Set(prev).add(productId));
    try {
      await action();
    } catch {
      // CartContext's updateItem/removeItem already show a toast on failure.
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  }

  const items = cart?.items ?? [];
  const subtotal = Number(cart?.subtotal ?? 0);
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;

  return (
    <>
      <Head>
        <title>Your cart | MontKailash</title>
      </Head>
      <Navbar title="Your Cart" />
      <main id="main-content" style={{ maxWidth: 900, margin: "0 auto", padding: "24px 24px 70px" }}>
        <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 6px", whiteSpace: "nowrap" }}>Your cart</h1>
        <div style={{ fontSize: 13, color: "var(--dark-gray)", marginBottom: 20 }}>
          Items from MontKailash {store.short}. Cart clears if you switch stores.
        </div>

        {/* Checked before the empty-state branch below - CartContext.refresh
            already tracks a failed fetch in `error`, but nothing used to
            read it, so a network blip on page load rendered exactly like a
            genuinely empty cart (items stays [] either way), silently
            telling a customer with a full cart that it was cleared. */}
        {!loading && error && (
          <div role="alert" style={{ background: "var(--red-bg)", color: "var(--red)", fontSize: 13, padding: 12, borderRadius: "var(--radius-md)", marginBottom: 20 }}>
            Couldn&apos;t load your cart right now. Please try refreshing the page.
          </div>
        )}

        {loading && !cart && <div style={{ minHeight: 320 }} aria-hidden="true" />}

        {!loading && !error && items.length === 0 && (
          <EmptyState icon={ShoppingBag} title="Your cart is empty" actionHref="/products" actionLabel="Start shopping" />
        )}

        {items.length > 0 && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
              {items.map((line) => (
                <CartLine
                  key={line.product.id}
                  line={line}
                  storeShort={store.short}
                  busy={busyIds.has(line.product.id)}
                  onInc={() => withBusy(line.product.id, () => updateItem(line.product.id, line.qty + 1))}
                  onDec={() => withBusy(line.product.id, () => updateItem(line.product.id, line.qty - 1))}
                  onRemove={() => withBusy(line.product.id, () => removeItem(line.product.id))}
                />
              ))}
            </div>

            <div className="card card-pad">
              <SummaryRow label="Subtotal" value={subtotal} />
              <SummaryRow label="HST (13%)" value={tax} />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 17,
                  fontWeight: 800,
                  padding: "12px 0 0",
                  borderTop: "1px solid var(--light-gray)",
                  marginTop: 6,
                }}
              >
                <span>Total</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatCurrency(total)}</span>
              </div>
              <button onClick={() => router.push("/checkout")} className="btn btn-primary btn-block" style={{ marginTop: 16 }}>
                Checkout
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

function CartLine({ line, storeShort, busy, onInc, onDec, onRemove }) {
  const { product, qty, line_total } = line;
  return (
    <div className="card" style={{ display: "flex", gap: 14, padding: 14, opacity: busy ? 0.6 : 1 }}>
      <ProductImage product={product} style={{ width: 64, flex: "none" }} imgSizes="64px" fontSize={20} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{product.product_name}</div>
        <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: 8 }}>
          {product.size} · Current {storeShort} lot
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--light-gray)", borderRadius: "var(--radius-control)" }}>
            <button onClick={onDec} disabled={busy} aria-label="Decrease quantity" style={{ display: "flex", border: "none", background: "none", padding: "5px 10px", cursor: busy ? "default" : "pointer", color: "var(--charcoal)" }}>
              <Minus size={13} strokeWidth={2.5} />
            </button>
            <div style={{ padding: "0 8px", fontSize: 13, fontWeight: 600 }}>{qty}</div>
            <button onClick={onInc} disabled={busy} aria-label="Increase quantity" style={{ display: "flex", border: "none", background: "none", padding: "5px 10px", cursor: busy ? "default" : "pointer", color: "var(--charcoal)" }}>
              <Plus size={13} strokeWidth={2.5} />
            </button>
          </div>
          <button
            onClick={onRemove}
            disabled={busy}
            style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 12, color: "var(--red)", fontWeight: 600, cursor: busy ? "default" : "pointer", border: "none", background: "none", padding: 0 }}
          >
            <X size={12} strokeWidth={2.5} />
            Remove
          </button>
        </div>
      </div>
      <div style={{ fontSize: 15, fontWeight: 800, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
        {line_total != null ? formatCurrency(line_total) : "—"}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", color: "var(--dark-gray)" }}>
      <span>{label}</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatCurrency(value)}</span>
    </div>
  );
}
