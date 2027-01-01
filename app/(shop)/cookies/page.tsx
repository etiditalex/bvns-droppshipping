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
    "verification",
    "Sign-in security",
    "If you choose Google sign-in, the __Host-bvns_google cookie links your browser to that sign-in attempt for up to 10 minutes. For passkey registration or sign-in, __Host-bvns_passkey holds a temporary challenge reference for up to 5 minutes. These security cookies do not store your Google password or biometric data.",
    "These cookies support features you request. Rejecting optional analytics does not disable sign-in, the shopping cart or security checks.",
  ],
  [
    "storage",
    "Saved choices on this device",
    "BVNS stores the cart under bvns-cart in local storage. The bvns:visit-analytics entry remembers yes or no for optional analytics. Both can persist when the browser closes, until changed, cleared or removed by the browser. They are specific to the browser profile and site.",
    "Closing the floating product promotion saves bvns:spotlight-closed in session storage for the current tab. It normally clears when the tab session ends. Private browsing and browser session recovery can change how long these choices last.",
  ],
  [
    "analytics",
    "Optional site analytics",
    "When you allow analytics, BVNS records the page path, time, device category and available IP address. The bvns_visit cookie groups accepted page views into a visit. It expires after 30 minutes without an accepted page view.",
    "With analytics enabled we also count product clicks, cart additions and failed product images by product and visit. We use the last seven days of activity to improve recommendations and identify broken photos. Older event entries are removed when new events arrive.",
    "The activity report identifies searches without recording your search terms. It excludes payment references and form contents. Access is restricted to authorised administrators. BVNS schedules hourly deletion of activity records older than 30 days.",
  ],
  [
    "providers",
    "Other services and essential requests",
    "Product image hosts, hosting services and security systems may receive technical requests even when you reject analytics. A server may process an IP address to deliver pages or limit abusive traffic without setting an analytics cookie.",
    "Google sign-in and IntaSend may use their own storage for authentication, payment or fraud prevention. When you visit an external service its privacy and cookie controls apply. The BVNS setting cannot delete another site’s cookies or change your newsletter subscription.",
    "Shop pages load the Google Customer Reviews badge. The order confirmation page can also show the survey opt-in. Those Google scripts may use Google storage under Google’s controls. Declining the survey does not change your BVNS order.",
  ],
  [
    "choices",
    "Your cookie choices",
    "Optional analytics stays off until you opt in. Accept All allows analytics on this and future visits. Reject All keeps essential storage active and asks your browser to remove the visit cookie. You can continue shopping either way.",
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
        <time dateTime="2027-01-01">Last updated 1 January 2027</time>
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
                <Link href="/terms">Terms and Conditions</Link>
              </p>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
