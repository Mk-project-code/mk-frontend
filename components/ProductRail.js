import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ProductCard from "@/components/ProductCard";

// Shared horizontally-scrolling product rail — used by the homepage
// (pages/index.js) and the account dashboard (pages/account/index.js).
// Extracted from pages/index.js's original local component so both stay
// visually identical.

export default function ProductRail({ title, products, onQuickAdd, viewAllHref, compact = false }) {
  if (!products || products.length === 0) return null;
  return (
    <div style={{ marginBottom: compact ? 16 : 40 }}>
      <div className="section-heading" style={compact ? { marginBottom: 10 } : undefined}>
        <h2 style={compact ? { fontSize: 16 } : undefined}>{title}</h2>
        {viewAllHref && (
          <Link href={viewAllHref} style={{ fontSize: compact ? 12 : 13, fontWeight: 700, color: compact ? "var(--route-blue)" : "var(--teal-700)", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 4 }}>
            View all {!compact && <ArrowRight size={14} strokeWidth={2.5} />}
          </Link>
        )}
      </div>
      <div style={{ display: "flex", gap: compact ? 12 : 16, overflowX: "auto", paddingBottom: 10 }}>
        {products.map((p) => (
          <div key={p.id} style={{ flex: compact ? "0 0 172px" : "0 0 220px", minWidth: 0 }}>
            <ProductCard product={p} onQuickAdd={onQuickAdd} compact={compact} />
          </div>
        ))}
      </div>
    </div>
  );
}
