"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import VisitTracker from "./VisitTracker";
import styles from "./CookieBanner.module.css";

export default function CookieBanner() {
  const path = usePathname();
  const params = useSearchParams();
  return <PageChoice key={path + "?" + params.toString()} />;
}

function PageChoice() {
  const [choice, setChoice] = useState<boolean | null>(null);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  useEffect(() => {
    function open() {
      setCustom(true);
      setChoice(null);
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setChoice(null);
        setCustom(false);
        setAnalytics(false);
      }
    }
    window.addEventListener("bvns-settings", open);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("bvns-settings", open);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  function save(enabled: boolean) {
    setAnalytics(enabled);
    setChoice(enabled);
    if (!enabled)
      void fetch("/api/activity", { method: "DELETE", keepalive: true }).catch(
        () => {},
      );
  }
  if (choice !== null) return choice ? <VisitTracker /> : null;
  return (
    <section className={styles.sheet} aria-labelledby="cookie-title">
      <h2 id="cookie-title">Privacy &amp; cookie settings</h2>
      {custom ? (
        <div className={styles.info}>
          <p>
            <strong>Essential storage · Always on</strong>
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
          storage. You can change your choice on any page. Read our{" "}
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
