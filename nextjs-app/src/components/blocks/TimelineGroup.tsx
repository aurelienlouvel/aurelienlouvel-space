"use client";

import { TimelineDates } from "@/components/blocks/TimelineRow";
import {
  TimelineEntry,
  type TimelineCardRole,
} from "@/components/blocks/TimelineEntry";

export type TimelineGroupRole = {
  _id: string;
  title: string;
  contractType?: string | null;
  startDate: string | null;
  endDate: string | null;
  description?: unknown[] | null;
};

/**
 * Plusieurs postes consécutifs dans la même organisation : l'organisation une
 * seule fois (logo, nom), puis les postes empilés dessous, chacun avec son
 * titre et ses dates, reliés par un fil sous le logo. Tout le groupe est une
 * seule cible : au clic, chaque description se déplie sous son poste et le fil
 * s'allonge. Un seul poste reste un `TimelineRow`. Doit vivre dans une
 * `TimelineSection`.
 */
export function TimelineGroup({
  orgName,
  logoUrl,
  websiteUrl,
  roles,
  ongoingFallback = false,
}: {
  orgName: string;
  logoUrl: string | null;
  websiteUrl?: string | null;
  roles: TimelineGroupRole[];
  ongoingFallback?: boolean;
}) {
  const cardRoles: TimelineCardRole[] = roles.map((role) => ({
    id: role._id,
    title: role.title,
    contractType: role.contractType,
    startDate: role.startDate,
    endDate: role.endDate,
    description: role.description,
  }));

  return (
    <TimelineEntry
      id={roles[0]?._id ?? orgName}
      trackTitle={orgName}
      org={{ name: orgName, logoUrl, websiteUrl }}
      roles={cardRoles}
      logoAside={
        <span aria-hidden="true" className="mt-2 w-px flex-1 bg-stone-200" />
      }
      className="-mx-2 px-4 py-4"
      renderRole={(role) => (
        <>
          <span className="flex flex-wrap items-start justify-between gap-x-4">
            {/* Plus foncé une fois ouvert, pour se détacher de sa description. */}
            <span className="min-w-0 text-base text-stone-500 transition-colors duration-300 group-data-[open]/entry:text-stone-900 motion-reduce:transition-none">
              {role.title}
              {role.contractType && (
                <span className="text-stone-400"> · {role.contractType}</span>
              )}
            </span>
            {role.startDate && (
              <TimelineDates
                startDate={role.startDate}
                endDate={role.endDate}
                ongoingFallback={ongoingFallback}
                placement="aside"
              />
            )}
          </span>
          {role.startDate && (
            <TimelineDates
              startDate={role.startDate}
              endDate={role.endDate}
              ongoingFallback={ongoingFallback}
              placement="below"
            />
          )}
        </>
      )}
    />
  );
}
