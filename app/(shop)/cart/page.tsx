import { Suspense } from "react";
import CartClient from "./CartClient";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export const metadata = pageMetadata({
  title: `Your cart | ${SITE_NAME}`,
  description: `Your ${SITE_NAME} cart.`,
  path: "/cart",
  index: false,
});

export default function CartPage() {
  return (
    <>
      <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
        <CartClient />
      </Suspense>
    </>
  );
}
