import { InfoPage } from "@/components/pages/InfoPage";
import { localeAlternates } from "@/i18n/metadata";

export const revalidate = 60;
export const metadata = { alternates: localeAlternates("/info", "en") };

export default function Page() {
  return <InfoPage locale="en" />;
}
