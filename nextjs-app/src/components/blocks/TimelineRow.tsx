"use client";

import { formatDateRange } from "@/lib/date-utils";
import { useLocale } from "@/i18n/LocaleContext";
import { DateAgo } from "@/components/blocks/DateAgo";
import { TimelineEntry, WebsiteLink } from "@/components/blocks/TimelineEntry";

/** La plage de dates : à droite à partir de `sm`, sous le titre en mobile. */
export function TimelineDates({
  startDate,
  endDate,
  ongoingFallback = false,
  placement,
}: {
  startDate: string;
  endDate: string | null;
  ongoingFallback?: boolean;
  placement: "aside" | "below";
}) {
  const label = formatDateRange(
    startDate,
    endDate,
    ongoingFallback,
    useLocale(),
  );

  if (placement === "aside") {
    return (
      <DateAgo
        date={endDate ?? startDate}
        ongoing={!endDate}
        floating
        align="right"
        className="hidden shrink-0 sm:inline-flex"
      >
        <span className="whitespace-nowrap text-sm font-medium text-stone-600">
          {label}
        </span>
      </DateAgo>
    );
  }

  return (
    <DateAgo
      date={endDate ?? startDate}
      ongoing={!endDate}
      className="mt-0.5 sm:hidden"
    >
      <span className="text-sm font-medium text-stone-500">{label}</span>
    </DateAgo>
  );
}

/**
 * Une ligne de la timeline. Au clic, la description se déplie dessous (voir
 * `TimelineEntry`). Doit vivre dans une `TimelineSection`.
 *
 * `titleFirst` (Awards) : la ligne met le titre en gras et l'organisation
 * dessous.
 */
export function TimelineRow({
  id,
  orgName,
  logoUrl,
  websiteUrl,
  title,
  contractType,
  startDate,
  endDate,
  ongoingFallback = false,
  description,
  titleFirst = false,
}: {
  id: string;
  orgName: string | null;
  logoUrl: string | null;
  websiteUrl?: string | null;
  title: string;
  contractType?: string | null;
  startDate: string | null;
  endDate: string | null;
  ongoingFallback?: boolean;
  description?: unknown[] | null;
  titleFirst?: boolean;
}) {
  const primary = titleFirst || !orgName ? title : orgName;
  const secondary = titleFirst ? orgName : orgName ? title : null;

  return (
    <TimelineEntry
      id={id}
      trackTitle={orgName ? `${orgName} · ${title}` : title}
      org={{ name: orgName ?? title, logoUrl, websiteUrl }}
      roles={[
        {
          id,
          // Sans organisation, l'en-tête de la carte porte déjà le titre.
          title: orgName ? title : null,
          contractType,
          startDate,
          endDate,
          description,
        },
      ]}
      primary={primary}
      aside={
        startDate && (
          <TimelineDates
            startDate={startDate}
            endDate={endDate}
            ongoingFallback={ongoingFallback}
            placement="aside"
          />
        )
      }
      summary={
        (secondary || startDate) && (
          <div className="flex flex-col">
            {secondary && (
              <span className="text-base text-stone-500">
                {secondary}
                {contractType && (
                  <span className="text-stone-400"> · {contractType}</span>
                )}
              </span>
            )}
            {startDate && (
              <TimelineDates
                startDate={startDate}
                endDate={endDate}
                ongoingFallback={ongoingFallback}
                placement="below"
              />
            )}
          </div>
        )
      }
      className="-mx-2 px-4 py-4"
    />
  );
}

/**
 * Un side project : le titre en gras, les dates à droite (dessous en mobile),
 * puis son lien, cliquable sans déplier. Au clic, la ligne ne déplie que la
 * description ; sans description, elle ne s'ouvre pas.
 */
export function SideProjectRow({
  id,
  title,
  logoUrl,
  url,
  startDate,
  endDate,
  description,
}: {
  id: string;
  title: string;
  logoUrl: string | null;
  url: string | null;
  startDate: string | null;
  endDate: string | null;
  description?: unknown[] | null;
}) {
  return (
    <TimelineEntry
      id={id}
      trackTitle={title}
      org={{ name: title, logoUrl }}
      roles={[{ id, startDate: null, endDate: null, description }]}
      primary={title}
      aside={
        startDate && (
          <TimelineDates
            startDate={startDate}
            endDate={endDate}
            ongoingFallback
            placement="aside"
          />
        )
      }
      summary={
        (url || startDate) && (
          <div className="flex flex-col">
            {startDate && (
              <TimelineDates
                startDate={startDate}
                endDate={endDate}
                ongoingFallback
                placement="below"
              />
            )}
            {url && (
              <span className="mt-0.5 flex">
                <WebsiteLink url={url} />
              </span>
            )}
          </div>
        )
      }
      className="-mx-2 px-4 py-4"
    />
  );
}
