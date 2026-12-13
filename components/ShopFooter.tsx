import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export default function ShopFooter() {
  return (
    <footer className="bg-white text-[#191919]">
      <div className="mx-auto w-full max-w-[1440px] px-3 py-6 md:px-12">
        <p className="text-xl font-bold leading-6 text-[#E10600]">BVNS</p>
        <p className="mt-1.5 text-sm font-semibold leading-4 text-[#0E7A3B]">Shop Without Borders.</p>
      </div>
      <div className="bg-[#191919] text-white">
        <div className="mx-auto flex w-full max-w-[1440px] items-center gap-6 px-3 py-3.5 text-xs md:px-12">
          <span>
            © {new Date().getFullYear()} {SITE_NAME}
          </span>
          <Link href="/terms" className="ml-auto hover:underline">
            Terms
          </Link>
          <Link href="/contact" className="hover:underline">
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
}
