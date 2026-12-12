import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// A flat-priced product used to show "$25" on the PDP/ProductCard and
// "$25.00" two clicks later in the cart/checkout - both were rendering
// the same retail_price_cad value, just one with .toFixed(2) and one
// without. One helper, used everywhere a price renders, so that can't
// happen. (Was previously duplicated once, identically, as `currency()`
// in components/account/PurchaseInsights.js.)
export function formatCurrency(n) {
  return `$${Number(n).toFixed(2)}`;
}

// Order lists show a date only; anything showing exact progress (the
// order-tracking timeline, audit/login logs) shows date + time. Two
// variants, not a scattering of bare toLocaleDateString()/toLocaleString()
// calls each picking their own locale/options.
export function formatDate(value) {
  return new Date(value).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString("en-CA", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

// Shared by the account dashboard's greeting header and its inline
// counterpart in DashboardHeader.js, so both say the same thing at once.
export function dayPart() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

// Mirrors mk-backend/app/security.py's validate_password_policy exactly,
// so signup (login.js) and change-password (account/settings.js) reject a
// weak password instantly instead of only after a round trip to the
// backend. The backend re-validates independently regardless - this is
// purely for faster feedback, never the only check.
export function passwordPolicyError(password) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (new TextEncoder().encode(password).length > 72) return "Password must be 72 bytes or less (most passwords: 72 characters).";
  if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter.";
  if (!/[0-9]/.test(password)) return "Password must include at least one number.";
  return null;
}
