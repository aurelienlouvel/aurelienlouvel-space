import { InfoPage } from "@/components/pages/InfoPage";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/info" } };

export default function Page() {
  return <InfoPage locale="en" />;
}
