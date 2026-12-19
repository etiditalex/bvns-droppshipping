import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { CookieSettings } from "@/components/CookieBanner";
import Contents from "../privacy/Contents";
import styles from "../privacy/privacy.module.css";

export const metadata = pageMetadata({
  title: "BVNS | Kenya | Cookie Policy",
  description:
    "Learn how BVNS uses cookies for sign-in, saved carts and optional site analytics, and manage your preferences.",
  path: "/cookies",
});
const sections = [
  [
    "about",
    "How cookies work",
    "Cookies are small pieces of information that your browser sends back to a website. BVNS also uses local storage, which keeps information such as your shopping cart on this device.",
  ],
  [
    "essential",
    "Sign-in and shopping cart",
    "The bvns_customer cookie keeps you signed in for up to 30 days. Signing out ends your session. If you block this cookie, you may need to sign in again to complete checkout.",
    "Your cart stays in this browser until you remove the items or clear site data. Signing out alone does not empty your cart. On shared devices, sign out and remove saved items before leaving.",
  ],
  [
    "analytics",
    "Optional site analytics",
    "When you allow analytics, BVNS records the page path, time, device category and available IP address. The bvns_visit cookie groups accepted page views into a visit. It expires after 30 minutes without an accepted page view.",
    "The activity report identifies searches without recording your search terms. It excludes payment references and form contents. Access is restricted to authorised administrators. BVNS schedules hourly deletion of activity records older than 30 days.",
  ],
  [
    "choices",
    "Your cookie choices",
    "Accept All allows analytics on this and future visits. Reject All keeps essential storage active and asks your browser to remove the visit cookie. You can continue shopping either way.",
    "Choose Customise Cookies to switch site analytics on or off, then select Save preferences. BVNS remembers your choice in local storage across tabs and visits in this browser. If you clear BVNS site data or use a different browser profile, we will ask again. To update your choice at any time, select Change cookie settings below. Changing your choice does not erase activity already recorded.",
  ],
  [
    "browser",
    "Clearing browser data",
    "To remove saved information, open the privacy settings in your browser, find site data for bvns.co.ke and clear it. This may sign you out and empty your cart. It does not cancel confirmed orders or delete your account.",
  ],
  [
    "contact",
    "Contact BVNS",
    "For questions about cookies or your activity data, email our team. Please leave passwords and verification codes out of your message.",
  ],
] as const;
export default function CookiesPage() {
  return (
    <article className={styles.policy}>
      <div className={styles.crumb}>
        <Link href="/">Home</Link> / Cookie Policy
      </div>
      <header>
        <h1>BVNS | Kenya | Cookie Policy</h1>
        <time dateTime="2026-12-17">Last updated 17 December 2026</time>
      </header>
      <Contents items={sections.map(([id, title]) => ({ id, title }))} />
      <div className={styles.copy}>
        {sections.map(([id, title, ...paragraphs], i) => (
          <section key={id} id={id} tabIndex={-1}>
            <h2>
              {i + 1}. {title}
            </h2>
            {paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {id === "choices" && (
              <p>
                <CookieSettings />
              </p>
            )}
            {id === "contact" && (
              <p className={styles.links}>
                <a href="mailto:info@bvns.co.ke">info@bvns.co.ke</a>
                <Link href="/privacy">Privacy Policy</Link>
              </p>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
