import CheckoutFrame from "@/components/CheckoutFrame";
import CookieBanner from "@/components/CookieBanner";
import GoogleReviewBadge from "@/components/GoogleReviewBadge";
import "../market.css";
import { Suspense } from "react";
import MarketHeader from "@/components/MarketHeader";
import MobileDock from "@/components/MobileDock";
import ShopFooter from "@/components/ShopFooter";
import { getShopDepartments } from "@/lib/dropship/departments-server";

export default async function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const departments = await getShopDepartments();
  return (
    <>
      <Suspense fallback={null}>
        <CookieBanner />
      </Suspense>
      <GoogleReviewBadge />
      <CheckoutFrame
        header={
          <Suspense
            fallback={
              <div className="h-28 border-b border-hairline bg-white" />
            }
          >
            <MarketHeader departments={departments} />
          </Suspense>
        }
        footer={
          <>
            <ShopFooter />
            <MobileDock />
          </>
        }
      >
        {children}
      </CheckoutFrame>
    </>
  );
}
