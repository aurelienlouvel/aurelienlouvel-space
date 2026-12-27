import "server-only";
import { formatDateRange, formatMonth } from "@/lib/date-utils";
import { groupByOrganisation } from "@/lib/group-by-organisation";
import { client } from "@/sanity/client";
import {
  awardsQuery,
  educationQuery,
  experiencesQuery,
  profileQuery,
  sideProjectsQuery,
  toolGroupsQuery,
  toolsQuery,
  volunteerQuery,
  SOCIAL_PLATFORMS,
  type AwardItem,
  type EducationItem,
  type ExperienceItem,
  type Profile,
  type SideProjectItem,
  type SocialPlatform,
  type ToolGroupItem,
  type ToolItem,
  type VolunteerItem,
} from "@/sanity/queries";

const EMAIL = "hey@aurelienlouvel.space";
const WEBSITE = "https://aurelienlouvel.space";

// Ce que le CV dit et que /info ne dit pas : à modifier ici.
const LOCATION = "Paris, France";
const LANGUAGES = ["French", "English"];
const SKILLS = [
  "Product Discovery",
  "User Research",
  "Usability Testing",
  "Data Analysis",
  "Benchmarking",
  "Double Diamond",
  "UX & UI Design",
  "Interaction Design",
  "Mobile & SaaS Design",
  "Prototyping",
  "Design Systems",
  "Design Sprints",
  "Front-end",
  "3D",
];

export type ResumeLink = { label: string; url: string };

export type ResumeRole = {
  id: string;
  title: string;
  /** Type de contrat (« Freelance », « Apprenticeship »…). */
  detail: string | null;
  dates: string | null;
  description: unknown[] | null;
};

export type ResumeEntry = {
  id: string;
  /** La ligne en gras. */
  name: string;
  logoUrl: string | null;
  link: ResumeLink | null;
  /** À droite de la ligne en gras, quand ce n'est pas un poste qui les porte. */
  dates: string | null;
  roles: ResumeRole[];
  description: unknown[] | null;
};

export type ResumeData = {
  name: string;
  jobTitle: string | null;
  bio: string | null;
  /** Le pseudo, sans ses signes décoratifs. */
  alias: string | null;
  email: string;
  website: ResumeLink;
  location: string;
  languages: string[];
  socials: { platform: SocialPlatform; url: string }[];
  /** `work` : avant les compétences et les outils ; les autres sections suivent. */
  sections: {
    title: string;
    work?: boolean;
    /** Deux entrées par ligne. */
    compact?: boolean;
    entries: ResumeEntry[];
  }[];
  skills: string[];
  tools: string[];
};

type Organisation = {
  name: string;
  websiteUrl: string | null;
  logoUrl: string | null;
} | null;

/**
 * Un nom sans ses signes décoratifs, que la police n'a pas :
 * « oré ˖ ࣪⊹) » → « oré ».
 */
function plainName(name: string): string {
  const [plain] = name.split(/[^\u0020-\u024f\u2010-\u2026\u2122]/);
  return plain.trim() || name;
}

/** `https://www.konexio.eu/` → `konexio.eu` */
function displayUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
}

function siteLink(url: string | null | undefined): ResumeLink | null {
  return url ? { label: displayUrl(url), url } : null;
}

/** Les logos passent par Sanity en PNG : le PDF ne lit ni WebP ni SVG. */
function pngLogo(url: string | null | undefined): string | null {
  return url ? `${url.split("?")[0]}?w=96&h=96&fit=max&fm=png` : null;
}

function range(start: string | null, end: string | null, ongoing: boolean) {
  return start ? formatDateRange(start, end, ongoing) : null;
}

type Job = {
  _id: string;
  title: string;
  organisation: ({ _id: string } & NonNullable<Organisation>) | null;
  contractType?: { name: string } | null;
  startDate: string | null;
  endDate: string | null;
  description: unknown[] | null;
};

/** Expériences et formations : une organisation, un ou plusieurs postes. */
function groupedEntries(items: Job[], ongoing: boolean): ResumeEntry[] {
  return groupByOrganisation(items).map((group) => {
    const [first] = group;
    const org = first.organisation;
    return {
      id: first._id,
      name: plainName(org?.name ?? first.title),
      logoUrl: pngLogo(org?.logoUrl),
      link: null,
      // Sans organisation, le titre est déjà la ligne en gras.
      dates: org ? null : range(first.startDate, first.endDate, ongoing),
      roles: org
        ? group.map((item) => ({
            id: item._id,
            title: item.title,
            detail: item.contractType?.name ?? null,
            dates: range(item.startDate, item.endDate, ongoing),
            description: item.description,
          }))
        : [],
      description: org ? null : first.description,
    };
  });
}

/** Le contenu du CV : celui de /info, dans le même ordre, sans les stories. */
export async function getResumeData(): Promise<ResumeData | null> {
  const [
    profile,
    experiences,
    sideProjects,
    education,
    volunteering,
    awards,
    tools,
    toolGroups,
  ] = await Promise.all([
    client.fetch<Profile | null>(profileQuery),
    client.fetch<ExperienceItem[]>(experiencesQuery),
    client.fetch<SideProjectItem[]>(sideProjectsQuery),
    client.fetch<EducationItem[]>(educationQuery),
    client.fetch<VolunteerItem[]>(volunteerQuery),
    client.fetch<AwardItem[]>(awardsQuery),
    client.fetch<ToolItem[]>(toolsQuery),
    client.fetch<ToolGroupItem[]>(toolGroupsQuery),
  ]);
  if (!profile) return null;

  const socials = SOCIAL_PLATFORMS.flatMap((platform) => {
    const social = profile.socials?.find((s) => s.platform === platform);
    return social ? [{ platform, url: social.url }] : [];
  });

  // Dans l'ordre des groupes de /info, puis les outils sans groupe.
  const toolNames = new Set(
    [...toolGroups.flatMap((group) => group.tools ?? []), ...tools].map(
      (tool) => tool.name,
    ),
  );

  return {
    name: `${profile.firstName} ${profile.lastName}`,
    jobTitle: profile.jobTitle,
    bio: profile.bio,
    alias: profile.pseudo ? plainName(profile.pseudo) : null,
    email: EMAIL,
    website: { label: displayUrl(WEBSITE), url: WEBSITE },
    location: LOCATION,
    languages: LANGUAGES,
    socials,
    sections: [
      { title: "Experience", work: true, entries: groupedEntries(experiences, true) },
      {
        title: "Side projects",
        work: true,
        entries: sideProjects.map((project) => ({
          id: project._id,
          name: plainName(project.title),
          logoUrl: pngLogo(project.organisation?.logoUrl),
          link: siteLink(project.url ?? project.organisation?.websiteUrl),
          dates: range(project.startDate, project.endDate, true),
          roles: [],
          description: project.description,
        })),
      },
      { title: "Education", entries: groupedEntries(education, false) },
      {
        title: "Volunteer",
        entries: volunteering.map((item) => ({
          id: item._id,
          name: plainName(item.organisation?.name ?? item.title),
          logoUrl: pngLogo(item.organisation?.logoUrl),
          link: null,
          dates: null,
          roles: [
            {
              id: item._id,
              title: item.organisation ? item.title : "",
              detail: null,
              dates: range(item.startDate, item.endDate, true),
              description: item.description,
            },
          ],
          description: null,
        })),
      },
      {
        title: "Awards",
        compact: true,
        // Sans les descriptions, qui présentent le concours : le CV tient sur une page.
        entries: awards.map((award) => ({
          id: award._id,
          name: plainName(award.title),
          logoUrl: pngLogo(award.organisation?.logoUrl),
          link: null,
          dates: null,
          roles: [
            {
              id: award._id,
              title: plainName(award.organisation?.name ?? ""),
              detail: award.date ? formatMonth(award.date) : null,
              dates: null,
              description: null,
            },
          ],
          description: null,
        })),
      },
    ].filter((section) => section.entries.length > 0),
    skills: SKILLS,
    tools: [...toolNames],
  };
}
