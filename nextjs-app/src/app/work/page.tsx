import { WorkPage } from "@/components/pages/WorkPage";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/work" } };

export default function Page() {
  return <WorkPage locale="en" />;
}
