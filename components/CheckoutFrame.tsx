"use client";
import { useRef, useEffect } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import styles from "./CheckoutFrame.module.css";
const groups = [
  [
    "Help",
    [
      ["Contact support", "/contact"],
      ["Shipping information", "/shipping"],
      ["Returns and refunds", "/returns"],
      ["Cookie settings", "/cookies"],
    ],
  ],
  [
    "BVNS Kenya",
    [
      ["My account", "/account"],
      ["My orders", "/account"],
      ["Shopping guide", "/#faq"],
      ["Delivery to Kenya", "/shipping"],
    ],
  ],
  [
    "Browse by Category",
    [
      ["All products", "/?catalog=1"],
      ["Categories", "/#categories"],
      ["Best sellers", "/?view=best#best"],
      ["Top rated", "/?view=rated#best"],
      ["Top deals", "/?view=deals#best"],
    ],
  ],
] as const;
export default function CheckoutFrame({
  children,
  header,
  footer,
}: {
  children: React.ReactNode;
  header: React.ReactNode;
  footer: React.ReactNode;
}) {
  const segment = useSelectedLayoutSegment();
  const router = useRouter();
  const previousPage = useRef(false);
  useEffect(() => {
    if (segment !== "cart") previousPage.current = true;
  }, [segment]);
  if (segment !== "cart")
    return (
      <div className="min-h-screen bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] text-ink md:pb-0">
        {segment !== "terms" && segment !== "returns" && segment !== "cookies" && header}
        <main>{children}</main>
        {footer}
      </div>
    );
  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <button
          type="button"
          aria-label="Back to shopping"
          onClick={() => {
            if (
              !location.search &&
              history.length > 1 &&
              (document.referrer.startsWith(location.origin + "/") ||
                previousPage.current)
            )
              router.back();
            else router.push("/");
          }}
        >
          <ChevronLeft strokeWidth={1.6} />
        </button>
        <h1>Checkout</h1>
      </header>
      <div className={styles.strip} aria-hidden="true" />
      <main>{children}</main>
      <footer className={styles.footer}>
        <div className={styles.groups}>
          {groups.map(([title, links]) => (
            <section key={title}>
              <h2>{title}</h2>
              {links.map(([name, url], i) => (
                <span key={name}>
                  {i > 0 ? ", " : ""}
                  <Link href={url}>{name}</Link>
                </span>
              ))}
            </section>
          ))}
          <section>
            <h2>BVNS Kenya</h2>Global Shopping Made Easy. Delivery across Kenya
            in 14–30 days.
          </section>
        </div>
        <div className={styles.legal}>
          <div>
            <Link href="/privacy">Privacy Policy</Link> ·{" "}
            <Link href="/terms">Terms of Use</Link> ·{" "}
            <Link href="/cookies">Cookies</Link>
            <br />© {new Date().getFullYear()} BVNS Dropshipping. All rights
            reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
