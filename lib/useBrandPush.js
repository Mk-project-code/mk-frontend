import { useEffect, useState } from "react";

// Standard Push API boilerplate - applicationServerKey must be a
// Uint8Array, not the base64url string VAPID keys are normally shared as.
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

// Drives the brand portal's "enable notifications" toggle - subscribe()
// registers public/brand-sw.js, asks the browser's native permission
// prompt, and POSTs the resulting subscription to mk-backend's
// POST /brand/push/subscribe (see routers/brand_push.py). unsubscribe()
// reverses it. `supported` covers both "this browser can do Push API at
// all" and "VAPID_PUBLIC_KEY is actually configured" - the toggle should
// stay hidden, not shown-then-erroring, for either case.
export function useBrandPush() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!VAPID_PUBLIC_KEY || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    setSupported(true);

    navigator.serviceWorker
      .register("/brand-sw.js", { scope: "/brand/" })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(!!sub))
      .catch(() => {});
  }, []);

  async function subscribe() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return false;

      const reg = await navigator.serviceWorker.register("/brand-sw.js", { scope: "/brand/" });
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
      const json = sub.toJSON();
      const res = await fetch("/api/brand/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      if (!res.ok) return false;
      setSubscribed(true);
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/brand/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/brand/push/unsubscribe", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      return true;
    } finally {
      setBusy(false);
    }
  }

  return { supported, subscribed, busy, subscribe, unsubscribe };
}
