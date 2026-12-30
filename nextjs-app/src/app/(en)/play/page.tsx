import { PlayPage } from "@/components/pages/PlayPage";
import { localeAlternates } from "@/i18n/metadata";

export const revalidate = 60;
export const metadata = { alternates: localeAlternates("/play", "en") };

export default function Page() {
  return <PlayPage locale="en" />;
}
