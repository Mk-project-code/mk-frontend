import Head from "next/head";
import { useState } from "react";
import { Truck, AlertTriangle } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Brought closer to the UX/UI Wireframe Specification's "Delivery Dispatch
// and Exception Console" (section 8.5) - see mk-backend's admin.py delivery
// section comment for exactly what's real here (store scoping, employee
// assignment, a genuine failed-delivery/return exception path) versus
// what's deliberately left out (a route map/live GPS timeline - no
// location-tracking table exists in this schema).

const STATUS_LABEL = {
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  return_pending: "Return pending",
};
const STATUS_STYLE = {
  preparing: { background: "var(--amber-bg)", color: "var(--amber)" },
  out_for_delivery: { background: "var(--blue-bg)", color: "var(--blue)" },
  delivered: { background: "var(--teal-tint)", color: "var(--teal-700)" },
  return_pending: { background: "var(--red-bg)", color: "var(--red)" },
};

function deliveryAddressLine(o) {
  if (!o.delivery_address) return "No address on file";
  let line = o.delivery_postal ? `${o.delivery_address}, ${o.delivery_postal}` : o.delivery_address;
  if (o.delivery_unit_number) line += ` · Unit ${o.delivery_unit_number}`;
  return line;
}

// Drivers never go up to a unit - the customer comes down to the vehicle
// (see checkout.js's matching note) - so this is what a driver actually
// pages/texts to get them down, shown separately since it's the one piece
// of delivery info that needs to be *acted on* on arrival, not just read.
function deliveryBuzzerLine(o) {
  return o.delivery_buzzer_code ? `Buzzer/name to page: ${o.delivery_buzzer_code}` : null;
}

export default function DeliveryPage({ staff, items: initialItems, exceptions: initialExceptions, eligibleStaffByStore }) {
  const [items, setItems] = useState(initialItems);
  const [exceptions, setExceptions] = useState(initialExceptions);
  const { showToast } = useToast();

  function applyUpdate(updated) {
    if (updated.status === "delivered") {
      setItems((prev) => prev.filter((o) => o.id !== updated.id));
      return;
    }
    if (updated.status === "return_pending") {
      setItems((prev) => prev.filter((o) => o.id !== updated.id));
      setExceptions((prev) => [updated, ...prev]);
      return;
    }
    if (updated.status === "returned") {
      setExceptions((prev) => prev.filter((o) => o.id !== updated.id));
      return;
    }
    setItems((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
  }

  async function runAction(id, path, options, failMessage) {
    const res = await fetch(`/api/admin/delivery/${id}/${path}`, options);
    if (res.ok) {
      applyUpdate(await res.json());
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || failMessage, { variant: "error" });
    }
  }

  const advance = (id) => runAction(id, "advance", { method: "PATCH" }, "Couldn't advance that delivery.");
  const assign = (id, staffId) =>
    runAction(
      id,
      "assign",
      { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ staff_id: Number(staffId) }) },
      "Couldn't assign that employee."
    );
  const failDelivery = (id) => {
    const reason = window.prompt("Reason the delivery failed (optional):", "");
    if (reason === null) return; // cancelled the prompt
    runAction(id, "fail", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason: reason || null }) }, "Couldn't record that failed attempt.");
  };
  const confirmReturn = (id) => runAction(id, "return-received", { method: "POST" }, "Couldn't reconcile that return.");

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Delivery dispatch | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Delivery dispatch</h1>

      {exceptions.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <AlertTriangle size={16} strokeWidth={2.25} color="var(--red)" />
            <h2 style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>Failed deliveries awaiting return</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {exceptions.map((o) => (
              <div key={o.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, borderColor: "var(--red)" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {o.order_number} <span style={{ fontWeight: 500, color: "var(--dark-gray)" }}>· {o.store_name}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                    {o.contact_name} {o.contact_phone ? `· ${o.contact_phone}` : ""} · ${o.total}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <span className="chip" style={STATUS_STYLE[o.status]}>
                    {STATUS_LABEL[o.status]}
                  </span>
                  <button onClick={() => confirmReturn(o.id)} className="btn btn-primary btn-sm">
                    Confirm return received
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((o) => {
          const eligible = eligibleStaffByStore[o.store] || [];
          return (
            <div key={o.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>
                  {o.order_number} <span style={{ fontWeight: 500, color: "var(--dark-gray)" }}>· {o.store_name}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                  {o.contact_name} {o.contact_phone ? `· ${o.contact_phone}` : ""} · ${o.total}
                </div>
                {/* Null for orders placed before delivery_address was persisted
                    (see mk-backend/app/routers/orders.py) - falls back to
                    "no address on file" rather than silently omitting the line. */}
                <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>{deliveryAddressLine(o)}</div>
                {deliveryBuzzerLine(o) && (
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--deep-navy)", marginTop: 2 }}>{deliveryBuzzerLine(o)}</div>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <select
                  value={eligible.find((s) => s.name === o.delivery_driver)?.id ?? ""}
                  onChange={(e) => e.target.value && assign(o.id, e.target.value)}
                  className="input"
                  style={{ padding: "6px 8px", fontSize: 12, maxWidth: 160 }}
                >
                  <option value="">{o.delivery_driver || "Assign employee…"}</option>
                  {eligible.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role})
                    </option>
                  ))}
                </select>
                <span className="chip" style={STATUS_STYLE[o.status]}>
                  {STATUS_LABEL[o.status]}
                </span>
                {o.status === "out_for_delivery" && (
                  <button onClick={() => failDelivery(o.id)} className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
                    Mark failed
                  </button>
                )}
                <button onClick={() => advance(o.id)} className="btn btn-primary btn-sm">
                  Advance
                </button>
              </div>
            </div>
          );
        })}
        {items.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Truck size={22} strokeWidth={2} />
            </div>
            No active deliveries.
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "delivery");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/delivery", req);
  return {
    props: {
      staff: guard.staff,
      items: data?.items ?? [],
      exceptions: data?.exceptions ?? [],
      eligibleStaffByStore: data?.eligible_staff_by_store ?? {},
    },
  };
}
