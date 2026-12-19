"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import VisitTracker from "./VisitTracker";
import styles from "./CookieBanner.module.css";

const key = "bvns:visit-analytics";

function readChoice() {
  try {
    const saved = localStorage.getItem(key);
    return saved === "yes" ? true : saved === "no" ? false : null;
  } catch {
    return null;
  }
}

export default function CookieBanner() {
  const [choice, setChoice] = useState<boolean | null | undefined>(undefined);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  useEffect(() => {
    function open() {
      setCustom(true);
      setChoice(null);
    }
    function restore() {
      const saved = readChoice();
      setChoice(saved);
      setCustom(false);
      setAnalytics(saved === true);
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) restore();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) restore();
    }
    restore();
    window.addEventListener("storage", onStorage);
    window.addEventListener("bvns-settings", open);
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("bvns-settings", open);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  function save(enabled: boolean) {
    try {
      localStorage.setItem(key, enabled ? "yes" : "no");
    } catch {
      // Keep the choice in the shared layout when storage is blocked.
    }
    setAnalytics(enabled);
    setChoice(enabled);
    if (!enabled)
      void fetch("/api/activity", { method: "DELETE", keepalive: true }).catch(
        () => {},
      );
  }
  if (choice === undefined) return null;
  if (choice !== null) return choice ? <VisitTracker /> : null;
  return (
    <section className={styles.sheet} aria-labelledby="cookie-title">
      <h2 id="cookie-title">Privacy &amp; cookie settings</h2>
      {custom ? (
        <div className={styles.info}>
          <p>
            <strong>Essential storage &middot; Always on</strong>
            <br />
            Keeps you signed in and saves products in your cart.
          </p>
          <label>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
            />{" "}
            Site analytics
          </label>
          <p>
            Allow BVNS to record this page visit, device type and available IP
            address, and group visits with a 30-minute cookie.
          </p>
        </div>
      ) : (
        <p className={styles.info}>
          BVNS uses essential cookies and browser storage to keep you signed in
          and save your cart. With your permission, we also use a visit cookie
          to measure traffic and understand how people use our store. Select
          Accept All to allow analytics or Reject All to use only essential
          storage. You can change your choice in our{" "}
          <Link href="/cookies">Cookie Policy</Link>.
        </p>
      )}
      <div className={styles.actions}>
        {custom ? (
          <button onClick={() => save(analytics)}>Save preferences</button>
        ) : (
          <>
            <button onClick={() => save(true)}>Accept All</button>
            <button onClick={() => save(false)}>Reject All</button>
          </>
        )}
        <button className={styles.custom} onClick={() => setCustom(!custom)}>
          {custom ? "Back" : "Customise Cookies"} <span aria-hidden>›</span>
        </button>
      </div>
    </section>
  );
}
export function CookieSettings() {
  return (
    <button
      type="button"
      className="underline"
      onClick={() => window.dispatchEvent(new Event("bvns-settings"))}
    >
      Change cookie settings
    </button>
  );
}
