import { Suspense } from "react";
import type { Metadata } from "next";
import CartClient from "./CartClient";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<div className="min-h-[60vh] bg-gray-50" aria-busy="true" />}>
        <CartClient />
      </Suspense>
    </>
  );
}
