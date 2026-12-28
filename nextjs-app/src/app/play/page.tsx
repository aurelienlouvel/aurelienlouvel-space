import { PlayPage } from "@/components/pages/PlayPage";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/play" } };

export default function Page() {
  return <PlayPage locale="en" />;
}
