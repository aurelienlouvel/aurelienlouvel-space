import { WorkPage } from "@/components/pages/WorkPage";
import { localeAlternates } from "@/i18n/metadata";

export const revalidate = 60;
export const metadata = { alternates: localeAlternates("/work", "fr") };

export default function Page() {
  return <WorkPage locale="fr" />;
}
