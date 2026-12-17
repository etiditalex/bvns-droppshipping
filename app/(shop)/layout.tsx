import CookieBanner from "@/components/CookieBanner";
import "../market.css";
import { Suspense } from "react";
import MarketHeader from "@/components/MarketHeader";
import MobileDock from "@/components/MobileDock";
import ShopFooter from "@/components/ShopFooter";
import { getShopDepartments } from "@/lib/dropship/departments-server";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const departments = await getShopDepartments();
  return (
    <div className="min-h-screen bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] text-ink md:pb-0">
      <Suspense fallback={null}><CookieBanner /></Suspense>
      <Suspense fallback={<div className="h-28 border-b border-hairline bg-white" />}>
        <MarketHeader departments={departments} />
      </Suspense>
      <main>{children}</main>
      <ShopFooter />
      <MobileDock />
    </div>
  );
}
