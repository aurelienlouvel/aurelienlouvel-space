import { ViewTransition } from "react";
import { formatDate, formatDateTime } from "@/lib/date-utils";
import { client } from "@/sanity/client";
import {
  profileQuery,
  experiencesQuery,
  educationQuery,
  volunteerQuery,
  sideProjectsQuery,
  awardsQuery,
  toolsQuery,
  toolGroupsQuery,
  SOCIAL_PLATFORMS,
  type Profile,
  type ProfileStory,
  type ExperienceItem,
  type EducationItem,
  type VolunteerItem,
  type SideProjectItem,
  type AwardItem,
  type ToolItem,
  type ToolGroupItem,
} from "@/sanity/queries";
import {
  getAppleMusicPlaylistTracks,
  getAppIcons,
  getFavoriteLogo,
  getLatestCommit,
  getGitHubContributions,
  getLetterboxdEntries,
  getMapData,
  getStravaActivities,
} from "@/lib/info-fetchers";
import { PageShell } from "@/components/layout/PageShell";
import { SideProjectRow, TimelineRow } from "@/components/blocks/TimelineRow";
import { SocialPill } from "@/components/blocks/SocialPill";
import { TimelineGroup } from "@/components/blocks/TimelineGroup";
import { TimelineSection } from "@/components/blocks/TimelineEntry";
import { ToolGroups } from "@/components/blocks/ToolGroups";
import { StoryStack, type StorySlide } from "@/components/blocks/StoryStack";
import type { BoardGame } from "@/components/blocks/StoryCard";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { AnimatedItem } from "@/components/AnimatedItem";
import { ResumeDownload } from "@/components/ResumeDownload";
import { localize } from "@/i18n/content";
import type { Locale } from "@/i18n/locale";
import { getMessages } from "@/i18n/messages";

// Regroupe les entrées CONSÉCUTIVES qui pointent vers la même organisation
// (même `_id`), dans l'ordre manuel du Studio : deux postes chez 50a qui se
// suivent forment un groupe, mais un poste ailleurs entre les deux coupe le
// groupe. Une entrée sans organisation reste toujours seule.
function groupByOrganisation<T extends { organisation: { _id: string } | null }>(
  items: T[],
): T[][] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    const orgId = item.organisation?._id;
    if (last && orgId && last[0].organisation?._id === orgId) {
      last.push(item);
    } else {
      groups.push([item]);
    }
  }
  return groups;
}

// Default app icons of the video games card, picked by oré (256 px WebP).
const VALORANT_ICON = { imageUrl: "/games/valorant.webp", iconBg: null };
const TFT_ICON = { imageUrl: "/games/tft.webp", iconBg: null };

// Valorant artwork picked by oré, shown blurred behind the icons.
const DEFAULT_VIDEO_GAMES_BACKGROUND = "/games/background.webp";

// oré's favorite game: an extract of an official Valorant trailer, cropped to
// the card's 6:7 and muted.
function favoriteGameSlide(
  cardTitle: string | null,
  icon: string | null,
  locale: Locale,
): StorySlide {
  return {
    type: "video",
    cardTitle: cardTitle ?? getMessages(locale).stories.videoGame,
    icon: icon ?? "GameController03Icon",
    videoUrl: "/games/valorant.mp4",
    posterUrl: "/games/valorant-poster.webp",
    caption: "Valorant",
  };
}

function defaultVideoGameIcon(name: string | null) {
  const key = name?.trim().toLowerCase() ?? "";
  if (key === "valorant") return VALORANT_ICON;
  if (key === "tft" || key.includes("teamfight")) return TFT_ICON;
  return null;
}

// Apps oré enjoys using, in grid order, with their App Store id (the icon comes
// from there). Like the brands, the list lives here and not in Sanity.
const FAVORITE_APPS = [
  { name: "Amie", appId: 1548277133 },
  { name: "Bump", appId: 6471519217 },
  { name: "Joko", appId: 1378996692 },
  { name: "Luma", appId: 1546150895 },
  { name: "Trade Republic", appId: 1410703839 },
  { name: "Retro", appId: 6443709020 },
  { name: "Airbnb", appId: 401626263 },
  { name: "Shop", appId: 1223471316 },
  { name: "Luminar", appId: 6476109261 },
  { name: "BlaBlaCar", appId: 341329033 },
  { name: "DICE", appId: 898358948 },
  { name: "Pinterest", appId: 429047995 },
  { name: "Too Good To Go", appId: 1060683933 },
];

// Photo d'enfance d'oré, recadrée au format des cards (6/7), pour la story
// « me, myself & i ». Une image ajoutée sur cette story dans Sanity la remplace.
const PORTRAIT_STORY_KEY = "d32d8ac5a87a";
const PORTRAIT_URL = "/stories/portrait.webp";

// Board games card, favorite first. Box shots served by the publishers, cut out
// of their white background here: Hanabi Grands Feux (Cocktail Games, the
// edition with « Avalanche de couleurs ») and Sky Team (Scorpion Masqué).
const BOARD_GAMES: BoardGame[] = [
  {
    name: "Hanabi",
    imageUrl:
      "https://www.cocktailgames.com/wp-content/uploads/2019/07/Hanabi_grands_feux_boite_3D_BD.jpg",
    aspect: 582 / 890,
    cutout: {
      width: 171.8,
      left: -35.7,
      top: -6.1,
      clipPath:
        "polygon(20.9% 8.5%, 27% 5.5%, 79% 11.3%, 79% 88.3%, 27% 94.3%, 20.9% 91.3%)",
    },
  },
  {
    name: "Sky Team",
    imageUrl:
      "https://shop.scorpionmasque.com/cdn/shop/files/SkyTeamBox.jpg?width=900",
    aspect: 537 / 817,
    cutout: {
      width: 167.6,
      left: -33.9,
      top: -4.8,
      clipPath:
        "polygon(20.4% 6.1%, 27.6% 4.6%, 79.7% 7.8%, 78.9% 87.1%, 27.8% 95%, 21.1% 91%)",
    },
  },
];

const EMPTY_PHOTO_SLIDE: StorySlide = {
  type: "photo",
  imageUrl: null,
  alt: null,
  caption: null,
  cardTitle: null,
  icon: null,
};

// Resolves ONE story's slide data. Deliberately not awaited by its caller —
// InfoPage hands the resulting promises straight to StoryStack as-is, so each
// story's fetch (Music playlist scrape, Strava, GitHub, ...) streams into its
// own card independently via `use()` (see StoryStack.tsx) instead of every
// card sitting behind the slowest story in the list.
async function resolveStorySlide(
  story: ProfileStory,
  locale: Locale,
): Promise<StorySlide> {
  switch (story._type) {
    case "storyPhoto":
      return {
        type: "photo",
        imageUrl:
          story.imageUrl ??
          (story._key === PORTRAIT_STORY_KEY ? PORTRAIT_URL : null),
        alt: story.alt,
        caption: story.caption,
        cardTitle: story.cardTitle,
        icon: story.icon,
      };
    case "storyVideo":
      return {
        type: "video",
        videoUrl: story.videoFileUrl ?? story.url,
        caption: story.caption,
        cardTitle: story.cardTitle,
        icon: story.icon,
      };
    case "storyAppleMusic": {
      const variants = await getAppleMusicPlaylistTracks(story.url);
      return {
        type: "music",
        cardTitle: story.cardTitle,
        icon: story.icon,
        variants,
      };
    }
    case "storyStrava": {
      const activities = await getStravaActivities(story.shareUrl);
      return {
        type: "strava",
        cardTitle: story.cardTitle,
        icon: story.icon,
        variants: activities.map((activity) => ({
          activityName: activity.activityName ?? null,
          activityType: activity.activityType ?? null,
          speedKmh: activity.speedKmh ?? null,
          distanceKm: activity.distanceKm ?? null,
          durationSec: activity.durationSec ?? null,
          bpm: activity.bpm ?? null,
          elevationM: activity.elevationM ?? null,
          date: activity.date ? formatDateTime(activity.date, locale) : null,
          path: activity.path ?? [],
          city: activity.city ?? null,
        })),
      };
    }
    case "storyAppleMaps": {
      const map = await getMapData(story.address);
      return {
        type: "location",
        cardTitle: story.cardTitle,
        icon: story.icon,
        label: story.label ?? map?.label ?? story.address ?? null,
        timezone: map?.timezone ?? null,
        temperature: map?.temperature ?? null,
        weatherCode: map?.weatherCode ?? null,
        lat: map?.lat ?? null,
        lon: map?.lon ?? null,
      };
    }
    case "storyGithub": {
      const [commit, contributions] = await Promise.all([
        getLatestCommit(story.username, locale),
        getGitHubContributions(story.username),
      ]);
      return {
        type: "github",
        cardTitle: story.cardTitle,
        icon: story.icon,
        repo: commit?.repo ?? null,
        message: commit?.message ?? null,
        date: commit?.date ?? null,
        contributions: contributions?.days ?? null,
        totalContributions: contributions?.total ?? null,
        url: story.username ? `https://github.com/${story.username}` : null,
      };
    }
    case "storyValorant":
      // Legacy item (the old live "last match" card): its label was about
      // the last match, so the favorite game keeps its own.
      return favoriteGameSlide(null, story.icon, locale);
    case "storyVideoGames": {
      const games = (story.games ?? [])
        .filter((game) => game.name)
        .slice(0, 4)
        .map((game) => ({
          name: game.name,
          url: game.url,
          // Valorant and TFT get their default icon when none is set.
          ...(game.imageUrl
            ? { imageUrl: game.imageUrl, iconBg: null }
            : (defaultVideoGameIcon(game.name) ?? {
                imageUrl: null,
                iconBg: null,
              })),
        }));
      if (games.length === 0) {
        return favoriteGameSlide(story.cardTitle, story.icon, locale);
      }
      return {
        type: "videoGames",
        cardTitle: story.cardTitle,
        icon: story.icon,
        backgroundUrl: story.backgroundUrl ?? DEFAULT_VIDEO_GAMES_BACKGROUND,
        games,
      };
    }
    case "storyLetterboxd": {
      const entries = await getLetterboxdEntries(story.username);
      return {
        type: "letterboxd",
        cardTitle: story.cardTitle,
        icon: story.icon,
        variants: entries.map((entry) => ({
          filmTitle: entry.filmTitle ?? null,
          filmYear: entry.filmYear ?? null,
          date: entry.watchedDate ? formatDate(entry.watchedDate, locale) : null,
          rating: entry.rating ?? null,
          posterUrl: entry.posterUrl ?? null,
          filmUrl: entry.filmUrl ?? null,
        })),
      };
    }
    case "storyBgg":
      // The Sanity item only sets the label and icon; the games are picked by
      // oré, not read from BoardGameGeek anymore.
      return {
        type: "boardGames",
        cardTitle: story.cardTitle,
        icon: story.icon,
        games: BOARD_GAMES,
      };
    // Seuls le titre et l'icône de la carte viennent de Sanity.
    case "storyFavoriteApps": {
      const icons = await getAppIcons(FAVORITE_APPS.map((app) => app.appId));
      return {
        type: "favorites",
        kind: "apps",
        cardTitle: story.cardTitle,
        icon: story.icon,
        items: FAVORITE_APPS.map(({ name, appId }) => ({
          _key: String(appId),
          name,
          note: null,
          url: null,
          affiliateUrl: null,
          logoUrl: icons.get(appId) ?? null,
        })),
      };
    }
    case "storyFavoriteFoundries": {
      const items = await Promise.all(
        (story.items ?? []).map(async (item) => ({
          _key: item._key,
          name: item.name,
          note: item.note,
          url: item.url,
          affiliateUrl: item.affiliateUrl ?? null,
          logoUrl: item.logoUrl ?? (await getFavoriteLogo(item.url)),
        })),
      );
      return {
        type: "favorites",
        kind: "foundries",
        cardTitle: story.cardTitle,
        icon: story.icon,
        items,
      };
    }
    // Les marques sont des stickers préparés (BrandStickers) : seuls le titre
    // et l'icône viennent de Sanity.
    case "storyFavoriteBrands":
      return {
        type: "favorites",
        kind: "brands",
        cardTitle: story.cardTitle,
        icon: story.icon,
        items: [],
      };
    case "storyFact":
      return {
        type: "fact",
        icon: story.icon,
        label: story.label,
        value: story.value,
        imageUrl: story.imageUrl,
        imageColors: [
          story.paletteDominant,
          story.paletteVibrant,
          story.paletteDarkVibrant,
        ],
        tagline: story.tagline,
      };
    default:
      // Unrecognized story type — surface the same "nothing to show" photo
      // placeholder StoryStack already falls back to elsewhere, rather than
      // null, so every story always yields a real slide promise 1:1 (no
      // post-hoc filtering, which would mean awaiting everything up front).
      return EMPTY_PHOTO_SLIDE;
  }
}

export async function InfoPage({ locale }: { locale: Locale }) {
  const [profile, experiences, sideProjects, education, volunteering, awards, tools, toolGroups] =
    localize(
      await Promise.all([
      client.fetch<Profile | null>(profileQuery),
      client.fetch<ExperienceItem[]>(experiencesQuery),
      client.fetch<SideProjectItem[]>(sideProjectsQuery),
      client.fetch<EducationItem[]>(educationQuery),
      client.fetch<VolunteerItem[]>(volunteerQuery),
      client.fetch<AwardItem[]>(awardsQuery),
      client.fetch<ToolItem[]>(toolsQuery),
      client.fetch<ToolGroupItem[]>(toolGroupsQuery),
      ]),
      locale,
    );

  const t = getMessages(locale).info;

  if (!profile) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-muted-foreground">{t.comingSoon}</p>
      </main>
    );
  }

  // Un promise par story, jamais awaited ici — StoryStack connaît le nombre
  // de slides tout de suite (juste la longueur du tableau) et anime la pile
  // dès le chargement de la page ; chaque carte reçoit son contenu dès que sa
  // propre promise se résout, indépendamment des autres (voir StoryStack.tsx).
  const stories = profile.stories ?? [];
  const slidePromises: Promise<StorySlide>[] =
    stories.length > 0
      ? stories.map((story) => resolveStorySlide(story, locale))
      : [Promise.resolve(EMPTY_PHOTO_SLIDE)];

  // Une entrée par plateforme, dans l'ordre de Sanity ; une plateforme sans
  // URL dans Sanity n'est simplement pas affichée.
  const socials = (profile.socials ?? []).filter(
    (social, index, all) =>
      SOCIAL_PLATFORMS.includes(social.platform) &&
      all.findIndex((s) => s.platform === social.platform) === index,
  );
  // Côté choisi dans Sanity ; sans choix, à gauche.
  const leftSocials = socials.filter((s) => s.side !== "right");
  const rightSocials = socials.filter((s) => s.side === "right");

  return (
    <ViewTransition default="none">
      <PageShell restore="top">
        <main className="w-full rounded-t-2xl bg-white">
          <div className="mx-auto max-w-3xl px-6 pt-20 pb-36 sm:px-10 sm:pb-48 sm:pt-20">
            {/* Hero: name + bio + socials  ↔  stories */}
            <div className="grid grid-cols-1 gap-10 md:grid-cols-[3fr_2fr] md:gap-12">
              {/* Left column */}
              <AnimatedItem delay={0.04} className="flex flex-col gap-6">
                <div className="flex items-start justify-between align-items gap-4 mx-2">
                  <div>
                    <h1 className="text-lg! leading-tight! font-bold tracking-tight text-stone-900">
                      {profile.firstName} {profile.lastName}
                    </h1>
                    {profile.jobTitle && (
                      <p className="mt-0.5 text-base text-stone-500">
                        {profile.jobTitle}
                      </p>
                    )}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="oré"
                    className="mt-1 h-5 w-auto shrink-0"
                  />
                </div>

                {profile.bio && (
                  <div className="rounded-3xl bg-stone-50 p-6">
                    <p className="text-base leading-relaxed text-stone-600">
                      {profile.bio}
                    </p>
                  </div>
                )}

                {socials.length > 0 && (
                  <TooltipProvider>
                    <div className="flex items-center justify-between gap-4 mx-2">
                      <div className="flex flex-wrap items-center gap-4">
                        {leftSocials.map((social) => (
                          <SocialPill key={social._key} social={social} />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-4">
                        {rightSocials.map((social) => (
                          <SocialPill key={social._key} social={social} />
                        ))}
                      </div>
                    </div>
                  </TooltipProvider>
                )}
              </AnimatedItem>

              {/* Right column — la pile anime immédiatement, chaque story streame son contenu */}
              <AnimatedItem delay={0.1}>
                <StoryStack slidePromises={slidePromises} />
              </AnimatedItem>
            </div>

            {/* Experience */}
            {experiences.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-8">{t.experience}</h4>
                </AnimatedItem>
                <TimelineSection section="experience" className="flex flex-col gap-4">
                  {groupByOrganisation(experiences).map((group, i) => {
                    const [exp] = group;
                    return (
                      <AnimatedItem key={exp._id} delay={0.12 + i * 0.05}>
                        {group.length > 1 && exp.organisation ? (
                          <TimelineGroup
                            orgName={exp.organisation.name}
                            logoUrl={exp.organisation.logoUrl}
                            websiteUrl={exp.organisation.websiteUrl}
                            roles={group.map((role) => ({
                              _id: role._id,
                              title: role.title,
                              contractType: role.contractType?.name ?? null,
                              startDate: role.startDate,
                              endDate: role.endDate,
                              description: role.description,
                            }))}
                            ongoingFallback
                          />
                        ) : (
                          <TimelineRow
                            id={exp._id}
                            description={exp.description}
                            orgName={exp.organisation?.name ?? null}
                            logoUrl={exp.organisation?.logoUrl ?? null}
                            websiteUrl={exp.organisation?.websiteUrl ?? null}
                            title={exp.title}
                            contractType={exp.contractType?.name ?? null}
                            startDate={exp.startDate}
                            endDate={exp.endDate}
                            ongoingFallback
                          />
                        )}
                      </AnimatedItem>
                    );
                  })}
                </TimelineSection>
              </section>
            )}

            {/* Side projects */}
            {sideProjects.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-8">{t.sideProjects}</h4>
                </AnimatedItem>
                <TimelineSection section="side_projects" className="flex flex-col gap-4">
                  {sideProjects.map((sp, i) => (
                    <AnimatedItem key={sp._id} delay={0.12 + i * 0.05}>
                      <SideProjectRow
                        id={sp._id}
                        title={sp.title}
                        logoUrl={sp.organisation?.logoUrl ?? null}
                        url={sp.url ?? sp.organisation?.websiteUrl ?? null}
                        startDate={sp.startDate}
                        endDate={sp.endDate}
                        description={sp.description}
                      />
                    </AnimatedItem>
                  ))}
                </TimelineSection>
              </section>
            )}

            {/* Education */}
            {education.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-8">{t.education}</h4>
                </AnimatedItem>
                <TimelineSection section="education" className="flex flex-col gap-4">
                  {groupByOrganisation(education).map((group, i) => {
                    const [edu] = group;
                    return (
                      <AnimatedItem key={edu._id} delay={0.12 + i * 0.05}>
                        {group.length > 1 && edu.organisation ? (
                          <TimelineGroup
                            orgName={edu.organisation.name}
                            logoUrl={edu.organisation.logoUrl}
                            websiteUrl={edu.organisation.websiteUrl}
                            roles={group.map((programme) => ({
                              _id: programme._id,
                              title: programme.title,
                              startDate: programme.startDate,
                              endDate: programme.endDate,
                              description: programme.description,
                            }))}
                          />
                        ) : (
                          <TimelineRow
                            id={edu._id}
                            description={edu.description}
                            orgName={edu.organisation?.name ?? null}
                            logoUrl={edu.organisation?.logoUrl ?? null}
                            websiteUrl={edu.organisation?.websiteUrl ?? null}
                            title={edu.title}
                            startDate={edu.startDate}
                            endDate={edu.endDate}
                          />
                        )}
                      </AnimatedItem>
                    );
                  })}
                </TimelineSection>
              </section>
            )}

            {/* Volunteer */}
            {volunteering.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-8">{t.volunteer}</h4>
                </AnimatedItem>
                <TimelineSection section="volunteer" className="flex flex-col gap-4">
                  {volunteering.map((vol, i) => (
                    <AnimatedItem key={vol._id} delay={0.12 + i * 0.05}>
                      <TimelineRow
                        id={vol._id}
                        description={vol.description}
                        orgName={vol.organisation?.name ?? null}
                        logoUrl={vol.organisation?.logoUrl ?? null}
                        websiteUrl={vol.organisation?.websiteUrl ?? null}
                        title={vol.title}
                        startDate={vol.startDate}
                        endDate={vol.endDate}
                        ongoingFallback
                      />
                    </AnimatedItem>
                  ))}
                </TimelineSection>
              </section>
            )}

            {/* Awards */}
            {awards.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-4">{t.awards}</h4>
                </AnimatedItem>
                <TimelineSection section="awards" className="flex flex-col gap-4">
                  {awards.map((award, i) => (
                    <AnimatedItem key={award._id} delay={0.12 + i * 0.05}>
                      <TimelineRow
                        id={award._id}
                        description={award.description}
                        orgName={award.organisation?.name ?? null}
                        logoUrl={award.organisation?.logoUrl ?? null}
                        websiteUrl={award.organisation?.websiteUrl ?? null}
                        title={award.title}
                        startDate={award.date}
                        endDate={null}
                        titleFirst
                      />
                    </AnimatedItem>
                  ))}
                </TimelineSection>
              </section>
            )}

            {/* Tools */}
            {tools.length > 0 && (
              <section className="mt-20 mx-2">
                <AnimatedItem delay={0.08}>
                  <h4 className="mb-4">{t.tools}</h4>
                </AnimatedItem>
                <AnimatedItem delay={0.12}>
                  <ToolGroups groups={toolGroups} tools={tools} />
                </AnimatedItem>
              </section>
            )}

            {/* Resume download */}
            <AnimatedItem delay={0.08} className="mt-24 flex justify-center">
              <ResumeDownload />
            </AnimatedItem>
          </div>
        </main>
      </PageShell>
    </ViewTransition>
  );
}
