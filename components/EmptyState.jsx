import Link from "next/link";

// Shared "nothing here yet" block - icon + title + description + a real
// next-action CTA. Previously every page that needed one either dropped
// a piece (products/index.js had no heading or CTA at all; account/watches.js
// and account/orders.js had no CTA), or built the identical icon/title/
// description/button structure inline with slightly different styling
// each time (search.js, account/wishlist.js). Reuses the existing
// .empty-state/.empty-state-icon classes (styles/globals.css) rather than
// introducing a new visual language.
export default function EmptyState({ icon: Icon, title, description, actionHref, actionLabel, className = "card empty-state" }) {
  return (
    <div className={className}>
      <div className="empty-state-icon">
        <Icon size={22} strokeWidth={2} />
      </div>
      {title && <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: "var(--charcoal)" }}>{title}</div>}
      {description && <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 16px" }}>{description}</p>}
      {actionHref && (
        <Link href={actionHref} className="btn btn-primary">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
