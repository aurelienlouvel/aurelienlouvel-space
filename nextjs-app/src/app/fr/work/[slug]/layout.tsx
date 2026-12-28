import ProjectLayout from "@/components/pages/ProjectLayout";
import { LocaleProvider } from "@/i18n/LocaleContext";

/** L'article traduit : le français s'arrête ici, le reste du site est en anglais. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider locale="fr">
      <ProjectLayout lang="fr">{children}</ProjectLayout>
    </LocaleProvider>
  );
}
