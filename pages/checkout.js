import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Store, Truck, Check, IdCard, Lock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AddressAutocomplete from "@/components/AddressAutocomplete";
import { useCart } from "@/lib/CartContext";
import { getStoredStore } from "@/lib/stores";
import { getCurrentUser } from "@/lib/auth";
import { getAddresses, getRewards } from "@/lib/accountData";
import { TAX_RATE } from "@/pages/cart";
import { formatCurrency } from "@/lib/utils";

// Checkout requires a signed-in account (a deliberate change - browsing and
// building a cart stay guest-friendly, see lib/CartContext.js/lib/stores.js
// for those). Anyone signed out gets bounced to sign in with a `returnTo`
// back here, rather than reaching payment and having the backend 401 the
// order (see mk-backend/app/routers/orders.py's create_order).
export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  if (!user) {
    return { redirect: { destination: "/account/login?returnTo=/checkout", permanent: false } };
  }
  // Lets step 1's delivery fields be prefilled from a saved address (see
  // account/delivery.js's address book, mk-backend's SavedAddress model -
  // its own docstring says it exists specifically for this) instead of
  // always requiring the customer to retype their address every order.
  const addresses = await getAddresses(req);
  const rewards = await getRewards(req);
  return { props: { addresses: addresses?.items ?? [], rewards: rewards ?? null } };
}

// Matches mk-backend's REDEMPTION_BLOCK_POINTS/VALUE (routers/rewards.py) -
// points redeem in flat $1.50-per-150-point blocks. Duplicated here (not
// fetched) since it's a fixed business rule, same as TAX_RATE below.
const REDEEM_BLOCK_POINTS = 150;
const REDEEM_BLOCK_VALUE = 1.5;

// Matches MontKailash.dc.html's isCheckout block (lines ~692-767): a
// 5-step flow (fulfilment -> contact -> payment -> review -> confirmation).
// Payment fields are cosmetic, same as the source - there's no real payment
// gateway wired up (other prototype actions are explicitly "simulated in
// this prototype"; checkout follows the same rule: a placed order is
// recorded for real, but nothing is actually charged).

const STEP_DEFS = [
  { n: 1, label: "Fulfilment" },
  { n: 2, label: "Details" },
  { n: 3, label: "Payment" },
  { n: 4, label: "Review" },
  { n: 5, label: "Done" },
];

const SLOT_LABELS = ["Today 3–4pm", "Today 4–5pm", "Today 5–6pm", "Tomorrow 10–11am", "Tomorrow 1–2pm", "Tomorrow 4–5pm"];

// Digits-only, capped, and grouped like a real card form - see the
// cardNumber/cardExpiry/cardCvc state comment above for why this exists on
// an otherwise-cosmetic field.
function formatCardNumber(raw) {
  return raw
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

function formatCvc(raw) {
  return raw.replace(/\D/g, "").slice(0, 4);
}

export default function CheckoutPage({ addresses, rewards }) {
  const { cart, loading, refresh } = useCart();
  const store = getStoredStore();

  const [step, setStep] = useState(1);
  const [fulfilment, setFulfilment] = useState(null); // 'pickup' | 'delivery'
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryPostal, setDeliveryPostal] = useState("");
  const [deliveryUnitNumber, setDeliveryUnitNumber] = useState("");
  const [deliveryBuzzerCode, setDeliveryBuzzerCode] = useState("");
  // "" = typing a fresh address; otherwise the id of the saved address
  // currently prefilling the two fields above, so switching addresses (or
  // the customer editing after picking one) is unambiguous.
  const [selectedAddressId, setSelectedAddressId] = useState("");

  function applySavedAddress(id) {
    setSelectedAddressId(id);
    if (!id) return;
    const saved = addresses.find((a) => String(a.id) === id);
    if (saved) {
      setDeliveryAddress(saved.address);
      setDeliveryPostal(saved.postal_code);
      setDeliveryUnitNumber(saved.unit_number || "");
      setDeliveryBuzzerCode(saved.buzzer_code || "");
    }
  }
  const [slotIndex, setSlotIndex] = useState(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  // Cosmetic (see this file's top comment - no real gateway, nothing
  // charged), but "cosmetic" isn't a license for unbounded input: these
  // used to be plain uncontrolled <input>s with no maxLength, so a customer
  // could paste/type a card number hundreds of digits long. Formatted +
  // capped the same way a real card form would be, and validated below so
  // "Review order" can't be reached with an obviously-wrong value.
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState(null);
  const [order, setOrder] = useState(null);
  // True while the review step re-fetches the cart before letting the
  // customer place the order - closes the gap where a store switch
  // earlier in the session (see lib/CartContext.js's mk:store-changed
  // listener, which now catches the *general* case) could otherwise still
  // leave this page's `cart` a request or two stale by the time the
  // customer reaches review. Belt-and-suspenders: makes the review total
  // provably fresh right before it's the number the customer commits to,
  // rather than relying on every possible earlier refresh having landed.
  const [reviewSyncing, setReviewSyncing] = useState(false);
  // How many $1.50 blocks of points the customer chose to redeem - capped
  // below by both their balance and the order subtotal, same caps
  // mk-backend's create_order re-validates server-side before charging.
  const [redeemBlocks, setRedeemBlocks] = useState(0);

  const isDelivery = fulfilment === "delivery";
  const step1Disabled = !fulfilment || slotIndex == null || (isDelivery && (!deliveryAddress || !deliveryPostal));
  const step2Disabled = !contactName || !contactEmail;
  const cardDigits = cardNumber.replace(/\D/g, "");
  const expiryMatch = cardExpiry.match(/^(\d{2})\/(\d{2})$/);
  const isExpiryValid = !!expiryMatch && Number(expiryMatch[1]) >= 1 && Number(expiryMatch[1]) <= 12;
  const step3Disabled =
    !termsAccepted || cardDigits.length !== 16 || !isExpiryValid || cardCvc.length < 3;

  const cartSubtotal = Number(cart?.subtotal ?? 0);
  const maxRedeemBlocks = Math.max(
    0,
    Math.min(
      Math.floor((rewards?.points_balance ?? 0) / REDEEM_BLOCK_POINTS),
      Math.floor(cartSubtotal / REDEEM_BLOCK_VALUE)
    )
  );
  const effectiveRedeemBlocks = Math.min(redeemBlocks, maxRedeemBlocks);
  const pointsDiscount = effectiveRedeemBlocks * REDEEM_BLOCK_VALUE;
  const afterPoints = Math.max(0, cartSubtotal - pointsDiscount);
  const reviewTax = afterPoints * TAX_RATE;
  const reviewTotal = afterPoints + reviewTax;

  useEffect(() => {
    if (step !== 4) return;
    setReviewSyncing(true);
    refresh()
      .catch(() => {})
      .finally(() => setReviewSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  async function placeOrder() {
    setPlacing(true);
    setPlaceError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          store: store.id,
          fulfilment,
          fulfilment_slot: SLOT_LABELS[slotIndex],
          contact_name: contactName,
          contact_email: contactEmail,
          contact_phone: contactPhone || undefined,
          delivery_address: isDelivery ? deliveryAddress : undefined,
          delivery_postal: isDelivery ? deliveryPostal : undefined,
          delivery_unit_number: isDelivery ? deliveryUnitNumber || undefined : undefined,
          delivery_buzzer_code: isDelivery ? deliveryBuzzerCode || undefined : undefined,
          redeem_points: effectiveRedeemBlocks * REDEEM_BLOCK_POINTS,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Couldn't place your order. Please try again.");
      }
      const data = await res.json();
      setOrder(data);
      setStep(5);
      refresh();
    } catch (e) {
      setPlaceError(e.message);
    } finally {
      setPlacing(false);
    }
  }

  if (!loading && (!cart || cart.items.length === 0) && step < 5) {
    return (
      <>
        <Head>
          <title>Checkout | MontKailash</title>
        </Head>
        <Navbar title="Checkout" />
        <main id="main-content" style={{ maxWidth: 760, margin: "0 auto", padding: "24px 24px 70px", textAlign: "center" }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 16px", color: "var(--deep-navy)" }}>Checkout</h1>
          <p style={{ color: "var(--dark-gray)", marginBottom: 16 }}>Your cart is empty.</p>
          <Link href="/products" className="btn btn-primary">
            Start shopping
          </Link>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Checkout | MontKailash</title>
      </Head>
      <Navbar title="Checkout" />
      <main id="main-content" style={{ maxWidth: 760, margin: "0 auto", padding: "24px 24px 70px" }}>
        <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 16px", color: "var(--deep-navy)" }}>Checkout</h1>
        <div style={{ display: "flex", gap: 6, marginBottom: 26 }}>
          {STEP_DEFS.map((s) => (
            <div key={s.n} style={{ flex: 1, textAlign: "center" }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  margin: "0 auto 4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  background: step >= s.n ? "var(--teal)" : "var(--light-gray)",
                  color: step >= s.n ? "#fff" : "var(--muted-gray)",
                }}
              >
                {s.n}
              </div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: step === s.n ? "var(--deep-navy)" : "var(--muted-gray)" }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {step === 1 && (
          <>
            <h2 style={{ fontSize: 19, margin: "0 0 16px" }}>Choose fulfilment</h2>
            <div className="grid-2-col" role="radiogroup" aria-label="Fulfilment method" style={{ gap: 14, marginBottom: 22 }}>
              <FulfilmentCard
                icon={Store}
                title="Pickup"
                subtitle={`Ready in 30 min at ${store.short}`}
                selected={fulfilment === "pickup"}
                onClick={() => setFulfilment("pickup")}
              />
              <FulfilmentCard
                icon={Truck}
                title="Delivery"
                subtitle="Employee delivery, ID required at vehicle"
                selected={fulfilment === "delivery"}
                onClick={() => setFulfilment("delivery")}
              />
            </div>

            {fulfilment && (
              <div
                role="note"
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                  background: "var(--amber-bg, #FFF8E6)",
                  border: "1px solid var(--amber, #D9A400)",
                  borderRadius: "var(--radius-md)",
                  padding: "12px 14px",
                  marginBottom: 18,
                  fontSize: 12.5,
                  color: "var(--deep-navy)",
                }}
              >
                <IdCard size={18} strokeWidth={2.25} style={{ flex: "none", marginTop: 1, color: "var(--amber, #D9A400)" }} />
                <span>
                  Please have a valid, non-expired government-issued photo ID (<strong>2 pieces if issued outside Ontario</strong>) and your payment
                  card ready to {isDelivery ? "receive your delivery" : "pick up your order"}.
                </span>
              </div>
            )}

            {isDelivery && (
              <div style={{ marginBottom: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                {addresses.length > 0 && (
                  <div>
                    <label className="field-label" htmlFor="saved-address">
                      Use a saved address
                    </label>
                    <select id="saved-address" value={selectedAddressId} onChange={(e) => applySavedAddress(e.target.value)} className="input">
                      <option value="">Enter a new address…</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} · {a.address}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="field-label" htmlFor="delivery-address">
                    Delivery address
                  </label>
                  <AddressAutocomplete
                    id="delivery-address"
                    required
                    value={deliveryAddress}
                    onChange={(address) => {
                      setSelectedAddressId("");
                      setDeliveryAddress(address);
                    }}
                    onSelect={(s) => {
                      setSelectedAddressId("");
                      setDeliveryAddress(s.address);
                      if (s.postal_code) setDeliveryPostal(s.postal_code);
                    }}
                    placeholder="Start typing your address…"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="delivery-postal">
                    Postal code
                  </label>
                  <input
                    id="delivery-postal"
                    required
                    value={deliveryPostal}
                    onChange={(e) => {
                      setSelectedAddressId("");
                      setDeliveryPostal(e.target.value);
                    }}
                    placeholder="L7R 2K3"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="delivery-unit">
                    Unit number <span style={{ fontWeight: 400, color: "var(--dark-gray)" }}>(if applicable)</span>
                  </label>
                  <input
                    id="delivery-unit"
                    value={deliveryUnitNumber}
                    onChange={(e) => setDeliveryUnitNumber(e.target.value)}
                    placeholder="e.g. 204"
                    className="input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="delivery-buzzer">
                    Buzzer code / name to page <span style={{ fontWeight: 400, color: "var(--dark-gray)" }}>(if an apartment)</span>
                  </label>
                  <input
                    id="delivery-buzzer"
                    value={deliveryBuzzerCode}
                    onChange={(e) => setDeliveryBuzzerCode(e.target.value)}
                    placeholder="e.g. #204 or your name"
                    className="input"
                  />
                </div>
                <p style={{ fontSize: 11.5, color: "var(--dark-gray)", margin: 0 }}>
                  Our drivers never go up to individual units for safety. We&apos;ll use this to page you down to the vehicle.
                </p>
              </div>
            )}

            {fulfilment && (
              <>
                <div className="field-label">
                  {isDelivery ? "Delivery window" : "Pickup window"}
                </div>
                <div
                  role="radiogroup"
                  aria-label={isDelivery ? "Delivery window" : "Pickup window"}
                  style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 22 }}
                >
                  {SLOT_LABELS.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={slotIndex === i}
                      onClick={() => setSlotIndex(i)}
                      style={{
                        cursor: "pointer",
                        textAlign: "center",
                        padding: "10px 4px",
                        border: `1px solid ${slotIndex === i ? "var(--teal)" : "var(--light-gray)"}`,
                        borderRadius: "var(--radius-control)",
                        fontSize: 12.5,
                        fontWeight: 600,
                        background: slotIndex === i ? "var(--teal-tint)" : "#fff",
                        color: slotIndex === i ? "var(--teal)" : "var(--charcoal)",
                        font: "inherit",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}

            <button
              onClick={() => setStep(2)}
              disabled={step1Disabled}
              className="btn btn-primary btn-block"
              style={{ background: step1Disabled ? "var(--light-gray)" : "var(--teal)" }}
            >
              Continue
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <h2 style={{ fontSize: 19, margin: "0 0 16px" }}>Contact details</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 22 }}>
              <div>
                <label className="field-label" htmlFor="contact-name">
                  Full name
                </label>
                <input
                  id="contact-name"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="input"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="contact-email">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="contact-phone">
                  Phone (optional)
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="(555) 555-5555"
                  className="input"
                />
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--dark-gray)", background: "var(--cream)", borderRadius: "var(--radius-control)", padding: 12, marginBottom: 22 }}>
              An eligible recipient must be present at the order address and may need to show ID.
            </div>
            <StepNav onBack={() => setStep(1)} onNext={() => setStep(3)} nextDisabled={step2Disabled} nextLabel="Continue to payment" />
          </>
        )}

        {step === 3 && (
          <>
            <h2 style={{ fontSize: 19, margin: "0 0 16px" }}>Payment</h2>
            {/* This is a real, honest signal that nothing here is charged
                or validated - placeOrder()'s POST body never sends these
                fields, and no payment gateway exists. Without this, the
                step looked identical in weight to every other form field
                on the site, silently implying real payment capture. */}
            <div
              role="note"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12.5,
                // #8a6110, not var(--amber) - same darkened value the
                // .mk-disclaimer class (globals.css) already uses for this
                // exact amber-on-amber-bg combination elsewhere - the raw
                // --amber token measures 2.77:1 here, failing WCAG AA (and
                // even the 3:1 UI-component minimum) on the one note that
                // tells the customer nothing will actually be charged.
                color: "#8a6110",
                background: "var(--amber-bg)",
                borderRadius: "var(--radius-control)",
                padding: "10px 14px",
                marginBottom: 16,
              }}
            >
              <Lock size={14} strokeWidth={2.25} style={{ flex: "none" }} />
              Demo checkout. No payment is actually processed or charged.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
              <div>
                <label className="field-label" htmlFor="payment-card-number">
                  Card number
                </label>
                <input
                  id="payment-card-number"
                  placeholder="4242 4242 4242 4242"
                  className="input"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  maxLength={19}
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="payment-expiry">
                    Expiry
                  </label>
                  <input
                    id="payment-expiry"
                    placeholder="MM/YY"
                    className="input"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="payment-cvc">
                    CVC
                  </label>
                  <input
                    id="payment-cvc"
                    placeholder="123"
                    className="input"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    maxLength={4}
                    value={cardCvc}
                    onChange={(e) => setCardCvc(formatCvc(e.target.value))}
                  />
                </div>
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--dark-gray)", marginBottom: 22, cursor: "pointer" }}>
              <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />
              I agree to the Terms of Sale and confirm I am the recipient or an authorized adult at this address.
            </label>
            <StepNav onBack={() => setStep(2)} onNext={() => setStep(4)} nextDisabled={step3Disabled} nextLabel="Review order" />
          </>
        )}

        {step === 4 && (
          <>
            <h2 style={{ fontSize: 19, margin: "0 0 16px" }}>Review &amp; place order</h2>
            <div className="card card-pad" style={{ marginBottom: 20 }}>
              <ReviewRow label="Store" value={`MontKailash ${store.short}`} />
              <ReviewRow label="Fulfilment" value={isDelivery ? "Delivery" : "Pickup"} />
              <ReviewRow label="Slot" value={slotIndex != null ? SLOT_LABELS[slotIndex] : ""} />
              <ReviewRow label="Recipient" value={contactName} />
              <ReviewRow label="Subtotal" value={formatCurrency(cartSubtotal)} />
              {pointsDiscount > 0 && <ReviewRow label="Points redeemed" value={`-${formatCurrency(pointsDiscount)}`} />}
              <ReviewRow label="HST (13%)" value={formatCurrency(reviewTax)} />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 15,
                  fontWeight: 800,
                  padding: "10px 0 0",
                  borderTop: "1px solid var(--light-gray)",
                  marginTop: 6,
                }}
              >
                <span>Total</span>
                <span>{formatCurrency(reviewTotal)}</span>
              </div>
            </div>
            {maxRedeemBlocks > 0 && (
              <div className="card card-pad" style={{ marginBottom: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700 }}>Use your points</span>
                  <span style={{ fontSize: 12, color: "var(--dark-gray)" }}>{rewards.points_balance} pts available</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="range"
                    min={0}
                    max={maxRedeemBlocks}
                    step={1}
                    value={effectiveRedeemBlocks}
                    onChange={(e) => setRedeemBlocks(Number(e.target.value))}
                    style={{ flex: 1 }}
                    aria-label="Points to redeem, in $1.50 blocks"
                  />
                  <span style={{ fontSize: 12.5, fontWeight: 700, minWidth: 90, textAlign: "right" }}>
                    {effectiveRedeemBlocks * REDEEM_BLOCK_POINTS} pts (-{formatCurrency(pointsDiscount)})
                  </span>
                </div>
              </div>
            )}
            {placeError && (
              <div role="alert" style={{ background: "var(--red-bg)", color: "var(--red)", fontSize: 13, padding: 12, borderRadius: "var(--radius-md)", marginBottom: 12 }}>
                {placeError}
              </div>
            )}
            <button onClick={placeOrder} disabled={placing || reviewSyncing} className="btn btn-primary btn-block">
              {placing ? "Placing order…" : reviewSyncing ? "Checking your cart…" : "Place order"}
            </button>
          </>
        )}

        {step === 5 && order && (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "var(--teal-tint)",
                color: "var(--teal)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <Check size={28} strokeWidth={2.5} />
            </div>
            <h2 style={{ fontSize: 20, margin: "0 0 8px" }}>Order confirmed</h2>
            <div style={{ fontSize: 14, color: "var(--dark-gray)", marginBottom: 4 }}>Order {order.order_number}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--teal)", marginBottom: 24 }}>
              {isDelivery ? "Delivery" : "Pickup"} · {SLOT_LABELS[slotIndex]}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <Link href="/account/orders" className="btn btn-primary">
                View order
              </Link>
              <Link href="/" className="btn btn-secondary">
                Continue shopping
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

function FulfilmentCard({ icon: Icon, title, subtitle, selected, onClick }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className="card"
      style={{
        cursor: "pointer",
        border: `2px solid ${selected ? "var(--teal)" : "var(--light-gray)"}`,
        padding: 18,
        width: "100%",
        textAlign: "left",
        font: "inherit",
        color: "inherit",
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: selected ? "var(--teal-tint)" : "var(--cream)",
          color: selected ? "var(--teal-700)" : "var(--dark-gray)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 10,
        }}
      >
        <Icon size={18} strokeWidth={2} />
      </div>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
      <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 4 }}>{subtitle}</div>
    </button>
  );
}

function StepNav({ onBack, onNext, nextDisabled, nextLabel }) {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <button onClick={onBack} className="btn btn-secondary" style={{ flex: 1 }}>
        Back
      </button>
      <button onClick={onNext} disabled={nextDisabled} className="btn btn-primary" style={{ flex: 2 }}>
        {nextLabel}
      </button>
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0" }}>
      <span style={{ color: "var(--dark-gray)" }}>{label}</span>
      <span style={{ fontWeight: 600 }}>{value}</span>
    </div>
  );
}
