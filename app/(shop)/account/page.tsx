import Account from "@/components/CustomerAccount";
export const metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};
export default function AccountPage() {
  return <Account />;
}
