import { useBrandPush } from "@/lib/useBrandPush";
import { useToast } from "@/lib/ToastContext";

// Lives on /brand/settings, not the top bar - explicit opt-in only, never
// auto-subscribes on page load. Hidden entirely (not shown-then-broken)
// if VAPID isn't configured yet or the browser doesn't support Push API -
// see useBrandPush's `supported` flag.
export default function BrandPushToggle() {
  const { supported, subscribed, busy, subscribe, unsubscribe } = useBrandPush();
  const { showToast } = useToast();

  if (!supported) return null;

  async function toggle() {
    if (subscribed) {
      const ok = await unsubscribe();
      showToast(ok ? "Push notifications turned off." : "Couldn't turn off push notifications.", { variant: ok ? undefined : "error" });
      return;
    }
    const ok = await subscribe();
    showToast(
      ok ? "Push notifications enabled." : "Couldn't enable push notifications - check your browser's notification permission.",
      { variant: ok ? undefined : "error" }
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "16px 0" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--charcoal)" }}>Push notifications</div>
        <div style={{ fontSize: 11.5, color: "var(--muted-gray)", marginTop: 1 }}>Get alerted on this device, even when the portal isn&apos;t open</div>
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className={`btn btn-sm ${subscribed ? "btn-secondary" : "btn-primary"}`}
        style={{ flex: "none" }}
      >
        {busy ? "…" : subscribed ? "Turn off" : "Turn on"}
      </button>
    </div>
  );
}
