"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { TranslateIcon } from "@hugeicons/core-free-icons";
import { HoverMenu, hoverMenuItem } from "@/components/nav/HoverMenu";
import { LanguageLink } from "@/components/nav/LanguageLink";
import { useLocale, useMessages } from "@/i18n/LocaleContext";
import { LOCALE_NAMES, LOCALES } from "@/i18n/locale";

/** Choix de la langue replié derrière une icône (pages projet). */
export function LanguageMenu() {
  const locale = useLocale();
  const label = useMessages().language;
  return (
    <HoverMenu
      label={label}
      align="start"
      triggerClassName="flex size-10 items-center justify-center rounded-full bg-stone-100 text-stone-400"
      contentClassName="w-40"
      trigger={<HugeiconsIcon icon={TranslateIcon} size={18} strokeWidth={1.8} />}
    >
      {() => (
        <ul>
          {LOCALES.map((l) => (
            <li key={l}>
              <LanguageLink language={l} className={hoverMenuItem(l === locale)}>
                {LOCALE_NAMES[l]}
              </LanguageLink>
            </li>
          ))}
        </ul>
      )}
    </HoverMenu>
  );
}
