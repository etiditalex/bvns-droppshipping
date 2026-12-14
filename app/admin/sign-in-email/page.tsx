import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { render } from "@react-email/render";
import AdminSignInCodeEmail from "@/emails/admin-sign-in-code";

export const metadata: Metadata = {
  title: "Sign-in email",
  robots: { index: false, follow: false, nocache: true },
};

export default async function SignInEmailPreview() {
  const logo = await readFile(path.join(process.cwd(), "public", "brand", "bvns-logo.jpg"));
  const html = await render(
    <AdminSignInCodeEmail code="482916" logoSrc={`data:image/jpeg;base64,${logo.toString("base64")}`} />
  );

  return <iframe title="BVNS sign-in email" srcDoc={html} className="fixed inset-0 h-screen w-screen border-0 bg-white" />;
}
