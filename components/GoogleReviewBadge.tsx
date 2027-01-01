"use client";

import Script from "next/script";
import { GOOGLE_CUSTOMER_REVIEWS_MERCHANT_ID } from "@/lib/google-customer-reviews";

declare global {
  interface Window {
    merchantwidget?: {
      start: (options: Record<string, string | number>) => void;
    };
  }
}

export default function GoogleReviewBadge() {
  return (
    <Script
      id="merchantWidgetScript"
      src="https://www.gstatic.com/shopping/merchant/merchantwidget.js"
      strategy="afterInteractive"
      onLoad={() => {
        window.merchantwidget?.start({
          merchant_id: GOOGLE_CUSTOMER_REVIEWS_MERCHANT_ID,
          position: "RIGHT_BOTTOM",
          region: "KE",
          mobileBottomMargin: 88,
        });
      }}
    />
  );
}
