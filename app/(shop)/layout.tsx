import { Suspense } from "react";
import MarketHeader from "@/components/MarketHeader";
import MobileDock from "@/components/MobileDock";
import ShopFooter from "@/components/ShopFooter";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F3F4F6] pb-16 text-[#191919] md:pb-0">
      <Suspense fallback={<div className="h-28 border-b border-hairline bg-white" />}>
        <MarketHeader />
      </Suspense>
      <main>{children}</main>
      <ShopFooter />
      <MobileDock />
    </div>
  );
}
