import { Suspense } from "react";
import type { Metadata } from "next";
import CartClient from "./CartClient";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <>
      <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
        <CartClient />
      </Suspense>
    </>
  );
}
