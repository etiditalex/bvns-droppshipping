import { Suspense } from "react";
import ConfirmationClient from "./ConfirmationClient";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export const metadata = pageMetadata({
  title: `Order confirmation | ${SITE_NAME}`,
  description: `Your ${SITE_NAME} order confirmation.`,
  path: "/order/confirmation",
  index: false,
});

export default function OrderConfirmationPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <ConfirmationClient />
    </Suspense>
  );
}
