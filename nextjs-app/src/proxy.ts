import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  localizePath,
  preferredLocale,
  stripLocale,
} from "@/i18n/locale";

/**
 * Une URL sans préfixe s'ouvre dans la langue choisie par le visiteur (cookie), sinon dans
 * celle de son navigateur : un lien vers `/info` mène un navigateur français à `/fr/info`.
 * Une URL qui a son préfixe le garde. Un robot, sans `Accept-Language`, lit l'anglais.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (stripLocale(pathname) !== pathname) return NextResponse.next();
  const chosen = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(chosen)
    ? chosen
    : preferredLocale(request.headers.get("accept-language"));
  if (locale === DEFAULT_LOCALE) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = localizePath(pathname, locale);
  return NextResponse.redirect(url);
}

// Les pages traduites seulement : ni l'accueil (`app/(en)/page.tsx` choisit déjà), ni `/play/edit`, ni l'API.
export const config = { matcher: ["/work/:path*", "/play", "/info"] };
