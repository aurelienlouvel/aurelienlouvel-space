import { notFound } from "next/navigation";
import { client } from "@/sanity/client";
import {
  projectDetailQuery,
  allProjectSlugsQuery,
  type ProjectDetail,
} from "@/sanity/queries";
import { fileRefToUrl, isVideoRef } from "@/lib/sanity-utils";
import { formatMonth, calcDuration } from "@/lib/date-utils";
import { Icon } from "@/components/primitives/Icon";
import { Tag } from "@/components/primitives/Tag";
import { DateAgo } from "@/components/blocks/DateAgo";
import { RoleBlock } from "@/components/blocks/RoleBlock";
import { ProjectMediaBlock } from "@/components/blocks/ProjectMediaBlock";
import { MatesBlock } from "@/components/blocks/MatesBlock";
import { ContentRenderer } from "@/components/blocks/ContentRenderer";
import { ProjectPageClient } from "@/components/layout/ProjectPageClient";
import { ReadingTime } from "@/components/project/ReadingTime";
import { TableOfContents } from "@/components/project/TableOfContents";
import { getTocEntries } from "@/lib/sections";
import { localize } from "@/i18n/content";
import type { Locale } from "@/i18n/locale";
import { getMessages } from "@/i18n/messages";
import { HugeiconsIcon } from "@hugeicons/react";
import { Separator } from "@/components/ui/Separator";
import {
  UserMultipleIcon,
  Calendar02Icon,
  Clock04Icon,
} from "@hugeicons/core-free-icons";

/**
 * Cadrage du header, par projet, quand « aligné en haut » ne va pas : un logo
 * seul sur un fond uni se place un peu sous le centre (oré, 31/12).
 */
const HEADER_POSITION: Record<string, string> = {
  "imagine-a-distinctive-identity-for-a-natural-honey-brand": "33%",
};

export async function projectStaticParams() {
  const slugs =
    await client.fetch<Array<{ slug: string }>>(allProjectSlugsQuery);
  return slugs.map((s) => ({ slug: s.slug }));
}

/**
 * Contenu seul : la coquille animée (ViewTransition + PageShell + feuille
 * blanche) est dans `layout.tsx`, et `loading.tsx` en tient le squelette le
 * temps de ce fetch. C'est ce découpage qui rend la transition instantanée.
 */
export async function ProjectPage({
  params,
  locale,
}: {
  params: Promise<{ slug: string }>;
  locale: Locale;
}) {
  const { slug } = await params;
  const project = localize(
    await client.fetch<ProjectDetail | null>(projectDetailQuery, { slug }),
    locale,
  );

  if (!project) notFound();

  const t = getMessages(locale).project;

  const mediaUrl = fileRefToUrl(project.thumbnailRef);
  const isVideo = isVideoRef(project.thumbnailRef);

  return (
    <>
      <ProjectPageClient
        title={project.title}
        redirectUrl={project.redirectUrl}
      />
      <div className="fixed top-[28vh] right-10 z-10 hidden sm:block">
        <TableOfContents
          entries={getTocEntries(project.content).map((entry) => ({
            ...entry,
            icon: <Icon name={entry.icon} size={16} strokeWidth={1.8} />,
          }))}
        />
      </div>

      <div className="px-4 sm:px-16 py-8 sm:py-12">
        <h1 className="max-w-[820px] text-pretty mb-8 text-4xl sm:text-6xl px-1 sm:px-0">
          {project.title}
        </h1>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-2">
          {/* Organisation */}
          {project.organisation && (
            <div className="flex items-center gap-2 flex-nowrap">
              {project.organisation.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={project.organisation.logoUrl}
                  alt=""
                  className="h-6 w-6 rounded-sm object-contain flex-shrink-0"
                />
              )}
              <span className="text-md font-medium text-zinc-700 whitespace-nowrap">
                {project.organisation.name}
              </span>
            </div>
          )}

          {/* Tags — colored */}
          {project.tags && project.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <Tag
                  key={tag._id}
                  name={tag.name}
                  color={tag.color}
                  icon={tag.icon}
                />
              ))}
            </div>
          )}

          <ReadingTime content={project.content} locale={locale} />
        </div>
      </div>

      {mediaUrl && (
        <ProjectMediaBlock
          url={mediaUrl}
          isVideo={isVideo}
          title={project.title}
          position={HEADER_POSITION[slug]}
        />
      )}

      <div className="px-6 sm:px-16 py-8 sm:py-12 flex flex-wrap gap-8 sm:gap-12">
        {/* Role */}
        {project.roles && project.roles.length > 0 && (
          <RoleBlock roles={project.roles} />
        )}

        {/* Mates */}
        {project.mates && project.mates.length > 0 && (
          <div className="shrink-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-400 mb-2">
              <HugeiconsIcon icon={UserMultipleIcon} size={12} strokeWidth={2} />
              {t.mates}
            </div>
            <MatesBlock mates={project.mates} />
          </div>
        )}

        {/* Timeline */}
        {project.startDate && (
          <div className="shrink-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-400 mb-3">
              <HugeiconsIcon icon={Calendar02Icon} size={12} strokeWidth={2} />
              {t.timeline}
            </div>
            <DateAgo
              date={project.endDate ?? project.startDate}
              ongoing={!project.endDate}
            >
              <p className="text-lg font-semibold text-zinc-700 whitespace-nowrap">
                {(() => {
                  const start = formatMonth(project.startDate!, locale);
                  const end = project.endDate
                    ? formatMonth(project.endDate, locale)
                    : t.present;
                  if (start === end) return start;
                  return (
                    <>
                      {start}
                      <span className="px-2 font-semibold text-zinc-400">→</span>
                      {end}
                    </>
                  );
                })()}
              </p>
            </DateAgo>
          </div>
        )}

        {/* Duration */}
        {project.startDate && (
          <div className="shrink-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-400 mb-3">
              <HugeiconsIcon icon={Clock04Icon} size={12} strokeWidth={2} />
              {t.duration}
            </div>
            <p className="text-lg font-semibold text-zinc-700 whitespace-nowrap">
              {calcDuration(project.startDate, project.endDate, locale)}
            </p>
          </div>
        )}
      </div>

      <Separator />

      <div className="mt-4">
        <ContentRenderer content={project.content} />
      </div>
    </>
  );
}
