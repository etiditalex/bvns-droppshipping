import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import PolicyArticle from "../privacy/PolicyArticle";
import { returnSections } from "./sections";

export const metadata = pageMetadata({
  title: "Returns and Refunds | BVNS Kenya",
  description:
    "How to cancel a BVNS order, report an issue, arrange a return or follow up on a refund in Kenya.",
  path: "/returns",
});
export default function ReturnsPage() {
  return (
    <PolicyArticle
      title="Returns and Refunds"
      sections={[
        {
          id: "help",
          title: "How to request help",
          body: (
            <p>
              Email <a href="mailto:info@bvns.co.ke">info@bvns.co.ke</a> with
              your order reference, the item and the outcome you would like.
              BVNS handles your request even when a supplier shipped your order.
              For late or missing deliveries, see{" "}
              <Link href="/shipping">Shipping information</Link>.
            </p>
          ),
        },
        ...returnSections,
        {
          id: "review",
          title: "Requesting a review",
          body: (
            <p>
              If you disagree with a decision,{" "}
              <Link href="/contact">contact BVNS</Link> with your reference and
              ask for a review. See{" "}
              <Link href="/terms#complaints">Complaints and legal rights</Link>{" "}
              in our Terms and Conditions.
            </p>
          ),
        },
      ]}
    />
  );
}
