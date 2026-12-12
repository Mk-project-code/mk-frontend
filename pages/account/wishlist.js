import Head from "next/head";
import { useState } from "react";
import { Heart } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import ProductCard from "@/components/ProductCard";
import EmptyState from "@/components/EmptyState";
import { getCurrentUser } from "@/lib/auth";
import { getWishlist } from "@/lib/accountData";
import { useCart } from "@/lib/CartContext";
import { useToast } from "@/lib/ToastContext";

// Matches WishlistPage.dc.html: a ProductCard grid with showRemove, and an
// empty state.

export default function WishlistPage({ user, items: initialItems }) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [items, setItems] = useState(initialItems);

  async function remove(productId) {
    const res = await fetch(`/api/wishlist/${productId}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items.map((i) => i.product));
    } else {
      showToast("Couldn't remove that item. Please try again.", { variant: "error" });
    }
  }

  if (!user) {
    return (
      <>
        <Navbar title="Your Wishlist" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to see your wishlist.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Your Wishlist | MontKailash</title>
      </Head>
      <Navbar />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 18px", color: "var(--deep-navy)" }}>Your Wishlist</h1>

          {items.length === 0 && (
            <EmptyState
              icon={Heart}
              title="Nothing saved yet"
              description="Tap the heart on any product to save it here for later."
              actionHref="/products"
              actionLabel="Start shopping"
            />
          )}

          {items.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 18 }}>
              {items.map((p) => (
                <ProductCard key={p.id} product={p} showRemove onRemove={(product) => remove(product.id)} onQuickAdd={(product) => addItem(product.id).catch(() => {})} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  if (!user) return { props: { user: null, items: [] } };
  const wishlist = await getWishlist(req);
  return { props: { user, items: (wishlist?.items ?? []).map((i) => i.product) } };
}
