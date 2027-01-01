"use client";

import { useLayoutEffect } from "react";
import Script from "next/script";
import {
  GOOGLE_CUSTOMER_REVIEWS_COUNTRY,
  GOOGLE_CUSTOMER_REVIEWS_MERCHANT_ID,
} from "@/lib/google-customer-reviews";

type OptInOrder = {
  orderId: string;
  email: string;
  estimatedDeliveryDate: string;
};

declare global {
  interface Window {
    renderOptIn?: () => void;
    gapi?: {
      load: (name: string, callback: () => void) => void;
      surveyoptin: {
        render: (options: Record<string, string | number>) => void;
      };
    };
    ___gcfg?: { lang: string };
  }
}

export default function GoogleReviewOptIn({
  orderId,
  email,
  estimatedDeliveryDate,
}: OptInOrder) {
  useLayoutEffect(() => {
    window.___gcfg = { lang: "en" };
    window.renderOptIn = function renderOptIn() {
      window.gapi?.load("surveyoptin", function () {
        window.gapi?.surveyoptin.render({
          merchant_id: GOOGLE_CUSTOMER_REVIEWS_MERCHANT_ID,
          order_id: orderId,
          email,
          delivery_country: GOOGLE_CUSTOMER_REVIEWS_COUNTRY,
          estimated_delivery_date: estimatedDeliveryDate,
          opt_in_style: "CENTER_DIALOG",
        });
      });
    };
  }, [orderId, email, estimatedDeliveryDate]);

  return (
    <Script
      src="https://apis.google.com/js/platform.js?onload=renderOptIn"
      strategy="afterInteractive"
    />
  );
}
