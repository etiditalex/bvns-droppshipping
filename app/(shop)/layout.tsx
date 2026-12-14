import { Suspense } from "react";
import MarketHeader from "@/components/MarketHeader";
import MobileDock from "@/components/MobileDock";
import ShopFooter from "@/components/ShopFooter";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] text-ink md:pb-0">
      <Suspense fallback={<div className="h-28 border-b border-hairline bg-white" />}>
        <MarketHeader />
      </Suspense>
      <main>{children}</main>
      <ShopFooter />
      <MobileDock />
    </div>
  );
}
