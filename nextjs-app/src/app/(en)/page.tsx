import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  LOCALE_COOKIE,
  isLocale,
  localizePath,
  preferredLocale,
} from "@/i18n/locale";

/**
 * L'accueil mène aux projets, dans la langue déjà choisie avec le sélecteur, sinon
 * dans celle du navigateur. Les autres URL gardent toujours leur langue.
 */
export default async function RootPage() {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(chosen)
    ? chosen
    : preferredLocale((await headers()).get("accept-language"));
  redirect(localizePath("/work", locale));
}
