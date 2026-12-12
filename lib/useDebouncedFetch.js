import { useCallback, useEffect, useRef } from "react";

// Shared debounce + stale-response-guard hook, pulled out of
// components/SearchAutocomplete.js's own inline version (200ms timer +
// a request-id ref) so admin type-to-filter inputs can use the same
// convention instead of firing a request on every keystroke - previously
// pages/admin/users/index.js and pages/admin/auditlog.js's two filters
// each fired immediately on every change, so typing a short query could
// send a request per character typed.
//
// Usage: `const debouncedFetch = useDebouncedFetch();` then, in a change
// handler, `debouncedFetch(async (isCurrent) => { ...fetch...; if
// (isCurrent()) setState(...); })`. `isCurrent()` mirrors
// SearchAutocomplete's requestIdRef check - a slower, older request whose
// response lands after a newer one has already fired should be discarded
// rather than overwriting the newer (correct) result.
export function useDebouncedFetch(delayMs = 200) {
  const timerRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return useCallback(
    (run) => {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        const requestId = ++requestIdRef.current;
        await run(() => requestId === requestIdRef.current);
      }, delayMs);
    },
    [delayMs]
  );
}
