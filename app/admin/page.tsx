import type { Metadata } from "next";
import AdminClient from "./AdminClient";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Admin | ${SITE_NAME}`,
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminClient />;
}
