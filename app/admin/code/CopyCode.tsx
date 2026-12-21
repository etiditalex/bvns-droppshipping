"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

export default function CopyCode() {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const digits = decodeURIComponent(window.location.hash.replace(/^#/, "")).replace(/\D/g, "").slice(0, 6);
    if (digits.length === 6) setCode(digits);
    window.history.replaceState(null, "", "/admin/code");
  }, []);

  const copy = async () => {
    if (code.length !== 6) return;
    setFailed(false);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 py-10 text-[#202826]">
      <section className="w-full max-w-[360px]">
        <Image src="/brand/bvns-logo.webp" alt="BVNS Shop Without Borders" width={190} height={67} priority className="mb-8 h-auto w-44" />
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight">Copy sign-in code</h1>
        <p className="mt-3 text-[15px] leading-6 text-[#56635e]">
          {code ? "Copy the code, then paste it on the sign-in page." : "Open the Copy code button in your sign-in email."}
        </p>
        {code ? (
          <p className="mt-6 rounded-lg border border-[#D7E5DC] bg-[#F3F7F4] px-4 py-4 text-center font-mono text-3xl font-bold tracking-[0.28em] text-[#151321]">
            {code}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void copy()}
          disabled={code.length !== 6}
          className="mt-6 min-h-12 w-full rounded-md bg-[#087549] px-4 py-3 font-semibold text-white hover:bg-[#065f3b] disabled:opacity-60"
        >
          {copied ? "Copied" : "Copy code"}
        </button>
        {copied ? <p role="status" className="mt-3 text-sm text-[#087549]">The code is on your clipboard.</p> : null}
        {failed ? <p role="status" className="mt-3 text-sm text-[#56635e]">Select the code above and copy it.</p> : null}
        <Link href="/admin" className="mt-6 block text-sm font-medium text-[#087549]">
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
