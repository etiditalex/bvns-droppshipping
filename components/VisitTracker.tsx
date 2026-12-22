"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export default function VisitTracker() {
  const path = usePathname();
  const params = useSearchParams();
  const last = useRef("");
  useEffect(() => {
    function send(event: string, id: unknown) {
      if (!id) return;
      void fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: "/", event, productId: Number(id) }),
        keepalive: true,
        referrerPolicy: "no-referrer",
      }).catch(() => {});
    }
    function click(e: MouseEvent) {
      if (e.target instanceof Element)
        send(
          "click",
          e.target
            .closest("[data-shop-id] a")
            ?.closest<HTMLElement>("[data-shop-id]")?.dataset.shopId,
        );
    }
    function cart(e: Event) {
      send("cart", (e as CustomEvent).detail);
    }
    function failed(e: Event) {
      if (
        e.target instanceof HTMLImageElement &&
        e.target.getAttribute("src") === "/brand/product-unavailable.svg"
      )
        send(
          "broken",
          e.target.closest<HTMLElement>("[data-shop-id]")?.dataset.shopId,
        );
    }
    document.addEventListener("click", click, true);
    document.addEventListener("load", failed, true);
    window.addEventListener("bvns-cart-add", cart);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("load", failed, true);
      window.removeEventListener("bvns-cart-add", cart);
    };
  }, []);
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
