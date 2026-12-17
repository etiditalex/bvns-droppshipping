"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export default function VisitTracker() {
  const path = usePathname();
  const params = useSearchParams();
  const last = useRef("");
  useEffect(() => {
    const key = path + "?" + params.toString();
    function track() {
      if (document.visibilityState !== "visible" || last.current === key)
        return;
      last.current = key;
      // Never transmit query values, checkout references or URL fragments.
      void fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, search: path === "/" && params.has("q") }),
        keepalive: true,
        referrerPolicy: "no-referrer",
      }).catch(() => {});
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) {
        last.current = "";
        track();
      }
    }
    track();
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", track);
    return () => {
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", track);
    };
  }, [path, params]);
  return null;
}
