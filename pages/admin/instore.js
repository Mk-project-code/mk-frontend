import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { ScanLine, Camera, CameraOff, X, Check, UserCheck, RotateCcw } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab } from "@/lib/staffAuth";
import { STORES } from "@/lib/stores";

// Staff side of the customer QR code feature (see pages/account/qr.js for
// the customer's screen, mk-backend/app/routers/instore.py for the
// backend). Three modes sharing one scan box:
//
//  - "New walk-in sale" ("before checkout"): scan required first, then
//    build a cart and submit - the order is created already linked to the
//    scanned account, same as an online purchase.
//  - "Take a phone order": no scan (the customer isn't present yet); just
//    contact info + a cart. Creates an order with no account attached.
//  - "Link a phone order" ("transfer the phone order"): scan required,
//    then pick from that store's unlinked phone orders to attach.
//
// Scanning itself has two paths: a plain auto-focused text field that a
// hardware barcode/QR scanner "types" into (the reliable, primary path -
// most real registers use dedicated scanner hardware, not a camera), and
// an optional in-browser camera path (jsQR) for stores without one.

const MODES = [
  { key: "walkin", label: "New walk-in sale" },
  { key: "phone", label: "Take a phone order" },
  { key: "link", label: "Link a phone order" },
];

function ScanBox({ onResolved }) {
  const [scanInput, setScanInput] = useState("");
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function resolveToken(token) {
    setResolving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/instore/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Couldn't read that code");
      onResolved(token, data);
      setScanInput("");
    } catch (e) {
      setError(e.message);
    } finally {
      setResolving(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!scanInput.trim()) return;
    resolveToken(scanInput.trim());
  }

  async function startCamera() {
    // navigator.mediaDevices is only exposed at all in a secure context
    // (https://, or localhost) - every mobile browser silently withholds
    // it over plain http://<lan-ip>, which getUserMedia below would then
    // report as an opaque failure indistinguishable from "no camera" or
    // "permission denied." Checking this first turns that into an
    // actionable message instead of one generic catch-all, since staff
    // hitting this page over a bare LAN IP (rather than the ngrok HTTPS
    // tunnel this project already documents in host-app-ngrok.sh) is the
    // most common reason "scan on mobile" fails.
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera access needs a secure (https://) connection. Open this page via the ngrok link, or use the barcode scanner / type the code instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      setError(null);
      tick();
    } catch {
      setError("Couldn't access the camera - use the scanner or type the code instead.");
    }
  }

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  function tick() {
    // jsQR is loaded lazily (client-only, needs no SSR) - a decode failure
    // on any given frame just means "keep looking," not an error.
    import("jsqr").then(({ default: jsQR }) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data) {
        stopCamera();
        resolveToken(code.data);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    });
  }

  useEffect(() => () => stopCamera(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="card card-pad">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontSize: 13, fontWeight: 700, color: "var(--charcoal)" }}>
        <ScanLine size={16} strokeWidth={2.25} />
        Scan the customer&apos;s code
      </div>
      <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <input
          ref={inputRef}
          value={scanInput}
          onChange={(e) => setScanInput(e.target.value)}
          placeholder="Scan with the register scanner, or type/paste the code"
          className="input"
          style={{ flex: 1 }}
          autoComplete="off"
        />
        <button type="submit" disabled={resolving || !scanInput.trim()} className="btn btn-primary btn-sm">
          {resolving ? "Checking…" : "Submit"}
        </button>
      </form>

      <button type="button" onClick={cameraOn ? stopCamera : startCamera} className="btn btn-secondary btn-sm">
        {cameraOn ? <CameraOff size={14} strokeWidth={2.5} /> : <Camera size={14} strokeWidth={2.5} />}
        {cameraOn ? "Stop camera" : "Use camera instead"}
      </button>

      {cameraOn && (
        <div style={{ marginTop: 10, position: "relative", maxWidth: 320 }}>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video ref={videoRef} muted playsInline style={{ width: "100%", borderRadius: "var(--radius-md)" }} />
          <canvas ref={canvasRef} style={{ display: "none" }} />
        </div>
      )}

      {error && (
        <div role="alert" style={{ marginTop: 10, fontSize: 12.5, color: "var(--red)" }}>
          {error}
        </div>
      )}
    </div>
  );
}

function CustomerCard({ customer, onReset }) {
  return (
    <div className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "var(--teal-tint)", border: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <UserCheck size={18} strokeWidth={2.25} color="var(--teal-700)" />
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--deep-navy)" }}>{customer.display_name}</div>
          <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
            {customer.masked_email} · {customer.tier.icon} {customer.tier.name} · {customer.points_balance} pts
          </div>
        </div>
      </div>
      <button onClick={onReset} className="btn-ghost" style={{ display: "flex", alignItems: "center", gap: 5, border: "none", background: "transparent", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "var(--dark-gray)" }}>
        <RotateCcw size={13} strokeWidth={2.5} />
        Scan someone else
      </button>
    </div>
  );
}

function ProductPicker({ onAdd }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      const res = await fetch(`/api/products?q=${encodeURIComponent(query)}&limit=8`);
      if (res.ok) {
        setResults((await res.json()).items || []);
        setHighlightedIndex(0);
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [q]);

  function select(p) {
    onAdd(p);
    setQ("");
    setResults([]);
  }

  // Real keyboard support (Arrow Up/Down/Enter/Escape) for what used to be
  // a click-only dropdown - same behavior components/SearchAutocomplete.js
  // already has, brought in directly here rather than importing that
  // component (it navigates to a product page on select; this needs an
  // onAdd(product) callback instead, a different shape).
  function onKeyDown(e) {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      select(results[highlightedIndex]);
    } else if (e.key === "Escape") {
      setResults([]);
    }
  }

  return (
    <div style={{ position: "relative" }}>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search products to add…"
        className="input"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="instore-product-results"
        aria-autocomplete="list"
      />
      {results.length > 0 && (
        <div id="instore-product-results" role="listbox" className="card" style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 20, maxHeight: 260, overflowY: "auto" }}>
          {results.map((p, i) => (
            <div
              key={p.id}
              role="option"
              aria-selected={i === highlightedIndex}
              onMouseEnter={() => setHighlightedIndex(i)}
              onClick={() => select(p)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "8px 12px",
                cursor: p.retail_price_cad != null ? "pointer" : "not-allowed",
                opacity: p.retail_price_cad != null ? 1 : 0.5,
                fontSize: 13,
                background: i === highlightedIndex ? "var(--teal-tint)" : "transparent",
              }}
            >
              <span>
                {p.brand} · {p.product_name}
              </span>
              <span style={{ fontWeight: 700 }}>{p.retail_price_cad != null ? `$${p.retail_price_cad}` : "Not priced"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CartEditor({ items, onQtyChange, onRemove }) {
  const subtotal = items.reduce((sum, i) => sum + Number(i.product.retail_price_cad) * i.qty, 0);
  return (
    <div style={{ marginTop: 12 }}>
      {items.map((i) => (
        <div key={i.product.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--light-gray)" }}>
          <div style={{ flex: 1, fontSize: 13 }}>{i.product.product_name}</div>
          <input
            type="number"
            min={1}
            value={i.qty}
            onChange={(e) => onQtyChange(i.product.id, Math.max(1, Number(e.target.value)))}
            className="input"
            style={{ width: 60, padding: "4px 8px" }}
          />
          <div style={{ width: 70, textAlign: "right", fontSize: 13, fontWeight: 700 }}>
            ${(Number(i.product.retail_price_cad) * i.qty).toFixed(2)}
          </div>
          <button onClick={() => onRemove(i.product.id)} aria-label="Remove item" style={{ border: "none", background: "none", cursor: "pointer", color: "var(--red)", display: "flex" }}>
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>
      ))}
      {items.length > 0 && (
        <div style={{ textAlign: "right", marginTop: 8, fontSize: 13, fontWeight: 700 }}>Subtotal: ${subtotal.toFixed(2)}</div>
      )}
    </div>
  );
}

export default function InstorePage({ staff }) {
  const [mode, setMode] = useState("walkin");
  const [store, setStore] = useState(STORES[0]?.id || "");
  const [token, setToken] = useState(null);
  const [customer, setCustomer] = useState(null);

  const [cartItems, setCartItems] = useState([]);
  const [fulfilment, setFulfilment] = useState("pickup");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [unlinkedOrders, setUnlinkedOrders] = useState([]);
  const [unlinkedLoading, setUnlinkedLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [result, setResult] = useState(null);

  function resetTransaction() {
    setToken(null);
    setCustomer(null);
    setCartItems([]);
    setContactName("");
    setContactEmail("");
    setContactPhone("");
    setUnlinkedOrders([]);
    setResult(null);
    setSubmitError(null);
  }

  function switchMode(next) {
    setMode(next);
    resetTransaction();
  }

  function onResolved(tok, data) {
    setToken(tok);
    setCustomer(data);
    if (mode === "walkin") {
      setContactName(data.display_name);
    }
  }

  function addToCart(product) {
    if (product.retail_price_cad == null) return;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { product, qty: 1 }];
    });
  }

  function updateQty(productId, qty) {
    setCartItems((prev) => prev.map((i) => (i.product.id === productId ? { ...i, qty } : i)));
  }

  function removeFromCart(productId) {
    setCartItems((prev) => prev.filter((i) => i.product.id !== productId));
  }

  async function loadUnlinkedOrders() {
    setUnlinkedLoading(true);
    try {
      const res = await fetch(`/api/admin/instore/unlinked-phone-orders?store=${store}`);
      const data = await res.json();
      setUnlinkedOrders(res.ok ? data.items : []);
    } finally {
      setUnlinkedLoading(false);
    }
  }

  useEffect(() => {
    if (mode === "link" && customer) loadUnlinkedOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, customer, store]);

  async function submitWalkinOrPhone() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const path = mode === "walkin" ? "create-order" : "create-phone-order";
      const res = await fetch(`/api/admin/instore/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          store,
          channel: mode === "walkin" ? "in_store" : "phone",
          token: mode === "walkin" ? token : undefined,
          fulfilment,
          contact_name: contactName,
          contact_email: contactEmail,
          contact_phone: contactPhone || undefined,
          items: cartItems.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Couldn't create the order");
      setResult({ orderNumber: data.order_number, linked: mode === "walkin" });
      setCartItems([]);
    } catch (e) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitLink(orderId) {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/admin/instore/link-order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, store, order_id: orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Couldn't link that order");
      setResult({ orderNumber: data.order_number, pointsAwarded: data.points_awarded, newBalance: data.new_points_balance });
      setUnlinkedOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (e) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmitCart = cartItems.length > 0 && contactName.trim() && contactEmail.trim() && (mode !== "walkin" || customer);

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>In-store / phone orders | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 6px" }}>In-store / phone orders</h1>
      <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 18px" }}>
        Scan a customer&apos;s in-store code to identify them before checkout or to attach a phone order to their
        account - both award real rewards points.
      </p>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <select value={store} onChange={(e) => setStore(e.target.value)} className="input" style={{ maxWidth: 220 }}>
          {STORES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => switchMode(m.key)}
              className="chip"
              style={{
                cursor: "pointer",
                border: "1px solid var(--light-gray)",
                borderRadius: "var(--radius-sm)",
                background: mode === m.key ? "var(--teal-tint)" : "#fff",
                color: mode === m.key ? "var(--teal-700)" : "var(--dark-gray)",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--teal-700)", fontWeight: 700, marginBottom: 8 }}>
            <Check size={16} strokeWidth={2.5} />
            Order {result.orderNumber} {result.linked || result.pointsAwarded ? "linked" : "created"}
          </div>
          {result.pointsAwarded != null && (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>
              {result.pointsAwarded} points awarded · new balance {result.newBalance} pts.
            </p>
          )}
          <button onClick={resetTransaction} className="btn btn-secondary btn-sm" style={{ marginTop: 10 }}>
            Start another
          </button>
        </div>
      ) : (
        <>
          {(mode === "walkin" || mode === "link") && !customer && <ScanBox onResolved={onResolved} />}
          {customer && <CustomerCard customer={customer} onReset={resetTransaction} />}

          {(mode === "walkin" || mode === "phone") && (mode === "phone" || customer) && (
            <div className="card card-pad" style={{ marginTop: 16 }}>
              <div className="grid-2-col" style={{ gap: 10, marginBottom: 14 }}>
                <div>
                  <label className="field-label" htmlFor="instore-contact-name">
                    Contact name
                  </label>
                  <input id="instore-contact-name" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Jordan Lee" className="input" />
                </div>
                <div>
                  <label className="field-label" htmlFor="instore-contact-email">
                    Contact email
                  </label>
                  <input id="instore-contact-email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="you@example.com" className="input" />
                </div>
                <div>
                  <label className="field-label" htmlFor="instore-contact-phone">
                    Contact phone (optional)
                  </label>
                  <input id="instore-contact-phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="(555) 555-5555" className="input" />
                </div>
                <div>
                  <label className="field-label" htmlFor="instore-fulfilment">
                    Fulfilment
                  </label>
                  <select id="instore-fulfilment" value={fulfilment} onChange={(e) => setFulfilment(e.target.value)} className="input">
                    <option value="pickup">Pickup</option>
                    <option value="delivery">Delivery</option>
                  </select>
                </div>
              </div>

              <ProductPicker onAdd={addToCart} />
              <CartEditor items={cartItems} onQtyChange={updateQty} onRemove={removeFromCart} />

              {submitError && (
                <div role="alert" style={{ marginTop: 12, fontSize: 12.5, color: "var(--red)" }}>
                  {submitError}
                </div>
              )}

              <button
                onClick={submitWalkinOrPhone}
                disabled={!canSubmitCart || submitting}
                className="btn btn-primary"
                style={{ marginTop: 16 }}
              >
                {submitting ? "Submitting…" : mode === "walkin" ? "Complete sale" : "Save phone order"}
              </button>
            </div>
          )}

          {mode === "link" && customer && (
            <div className="card card-pad" style={{ marginTop: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Unlinked phone orders at this store</div>
              {unlinkedLoading && <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>Loading…</div>}
              {!unlinkedLoading && unlinkedOrders.length === 0 && (
                <div className="empty-state">No unlinked phone orders from the last 24 hours at this store.</div>
              )}
              {unlinkedOrders.map((o) => (
                <div key={o.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--light-gray)" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{o.order_number}</div>
                    <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
                      {o.contact_name} · {o.contact_phone || o.contact_email} · ${Number(o.total).toFixed(2)}
                    </div>
                  </div>
                  <button onClick={() => submitLink(o.id)} disabled={submitting} className="btn btn-primary btn-sm">
                    Link to {customer.display_name}
                  </button>
                </div>
              ))}
              {submitError && (
                <div role="alert" style={{ marginTop: 12, fontSize: 12.5, color: "var(--red)" }}>
                  {submitError}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "instore");
  if (guard.redirect) return guard;
  return { props: { staff: guard.staff } };
}
