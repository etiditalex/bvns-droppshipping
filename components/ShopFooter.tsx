"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { SITE_NAME } from "@/lib/site";

const SHOP_LINKS = [
  { href: "/?catalog=1", label: "All products" },
  { href: "/#categories", label: "Categories" },
];

const COMPANY_LINKS = [
  { href: "/#faq", label: "About BVNS" },
  { href: "/shipping", label: "Kenya shipping" },
  { href: "/account", label: "Order status" },
  { href: "/terms#payments", label: "Payment options" },
];

const SUPPORT_LINKS = [
  { href: "/#faq", label: "Help center" },
  { href: "/terms#returns", label: "Returns & refunds" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
];

function Column({ heading, links }: { heading: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="text-sm font-bold text-ink">{heading}</p>
      <ul className="mt-2 space-y-2">
        {links.map((link) => (
          <li key={link.label}>
            <Link href={link.href} className="text-[13px] text-ink-muted hover:text-forest">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ShopFooter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubscribe = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || working) return;
    setWorking(true);
    setError(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; sent?: boolean };
      if (!res.ok) {
        setError(json.error ?? "The email could not be sent.");
        return;
      }
      if (!json.sent) {
        setError("No welcome email was sent. If you previously unsubscribed, contact info@bvns.co.ke to rejoin.");
        return;
      }
      setDone(true);
    } catch {
      setError("The email could not be sent.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <footer className="market-footer">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center gap-8 px-4 pb-8 pt-12 md:px-12 lg:px-20">
        <div className="order-2 flex w-full flex-col items-center gap-3 text-center">
          <div>
            <p className="text-sm font-bold text-ink">Join our newsletter</p>
            <p className="mt-1.5 text-[13px] text-ink-muted">Get new arrivals and deals by email.</p>
          </div>
          {done ? (
            <p className="text-sm font-medium text-forest">Check your inbox or spam folder for “You&apos;re on the BVNS list”. Repeat signups may not generate another email.</p>
          ) : (
            <form onSubmit={onSubscribe} className="flex w-full max-w-md items-center gap-2">
              <label className="sr-only" htmlFor="newsletter-email">
                Email
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                className="min-h-11 min-w-0 flex-1 rounded-full border border-green-200 bg-transparent px-4 text-base text-ink outline-none md:text-sm focus:ring-2 focus:ring-forest/30 "
              />
              <button type="submit" disabled={working} className="min-h-11 rounded-full bg-forest px-4 py-2 text-[13px] font-medium text-white hover:bg-forest-dark disabled:opacity-60">
                {working ? "Sending…" : "Subscribe"}
              </button>
            </form>
          )}
          {error ? <p className="text-sm text-brand">{error}</p> : null}
        </div>

        <div className="order-1 grid w-full grid-cols-2 gap-6 md:gap-4 lg:gap-8 md:grid-cols-[1fr_1fr_1.5fr_1fr_1fr]">
          <Column heading="Shop" links={SHOP_LINKS} />
          <Column heading="Company" links={COMPANY_LINKS} />
          <Link href="/" className="col-span-2 mx-auto self-center text-center md:col-span-1"><Image src="/brand/bvns-logo.webp" alt="BVNS Kenya" width={175} height={62} className="mx-auto rounded bg-white p-2"/><span className="mt-2 block text-xs">Global Shopping Made Easy.</span></Link>
          <Column heading="Support" links={SUPPORT_LINKS.slice(0,3)} />
          <Column heading="Legal" links={[{href:"/terms",label:"Terms"},SUPPORT_LINKS[3],{href:'/cookies',label:'Cookies'}]} />
        </div>

        <p className="order-3 w-full border-t border-green-200 pt-5 text-xs text-ink-muted">© {new Date().getFullYear()} {SITE_NAME} · BVNS Dropshipping. All rights reserved.</p>
      </div>
    </footer>
  );
}
