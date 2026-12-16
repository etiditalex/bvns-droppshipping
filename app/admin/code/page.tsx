import type { Metadata } from "next";
import CopyCode from "./CopyCode";

export const metadata: Metadata = {
  title: "Copy sign-in code",
  robots: { index: false, follow: false, nocache: true },
};

export default function CopyCodePage() {
  return <CopyCode />;
}
