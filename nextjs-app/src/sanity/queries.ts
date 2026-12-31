import { defineQuery } from "next-sanity";

export const projectsListQuery = defineQuery(`
  *[_type == "project"] | order(orderRank) {
    _id,
    title,
    "slug": slug.current,
    "thumbnailRef": thumbnail.asset._ref,
    "tags": tags[]->{ _id, name, color, icon },
    "organisation": organisation->{ name, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" }
  }
`);

export type ProjectListItem = {
  _id: string;
  title: string;
  slug: string;
  thumbnailRef: string | null;
  tags: Array<{
    _id: string;
    name: string;
    color: string | null;
    icon: string | null;
  }> | null;
  organisation: { name: string; logoUrl: string | null } | null;
};

const contentBlockFields = `
  _type,
  _key,
  "body": select(
    _type == "blockText" => body[] {
      ...,
      "children": children[] {
        ...,
        _type == "inlineTools" => {
          "tools": tools[] {
            "_id": _key,
            "name": coalesce(@->name, name),
            "logoUrl": coalesce(@->logo.asset->url, logo.asset->url) + "?w=96&q=90&auto=format",
            "url": coalesce(@->url, url),
            "referral": @->referral
          }
        }
      }
    },
    body
  ),
  layout,
  "items": items[] {
    _key,
    mediaType,
    "imageUrl": image.asset->url,
    "imageRef": image.asset._ref,
    "imageAlt": image.alt,
    "imageWidth": image.asset->metadata.dimensions.width,
    "imageHeight": image.asset->metadata.dimensions.height,
    "imageHotspot": image.hotspot,
    "imageCrop": image.crop,
    "videoFileUrl": videoFile.asset->url,
    videoUrl,
    caption,
    embedProvider,
    embedUrl,
    embedScrollable,
    embedScrollFactor,
    link,
    shortcuts,
    icon,
    value,
    unit,
    title,
    description,
    color
  },
  quote,
  author,
  authorRole,
  "avatarUrl": avatar.asset->url + "?w=72&q=80&auto=format",
  variant,
  title,
  provider,
  url,
  caption
`;

export const projectDetailQuery = defineQuery(`
  *[_type == "project" && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    "thumbnailRef": thumbnail.asset._ref,
    "organisation": organisation->{ name, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    startDate,
    endDate,
    "tags": tags[]->{ _id, name, color, icon },
    "roles": roles[]->{ _id, name, color, icon },
    "mates": contributors[defined(person)] {
      _key,
      "person": person->{ _id, firstName, lastName, "avatarUrl": avatar.asset->url + "?w=96&q=80&auto=format", linkedinUrl },
      "roles": roles[]->{ _id, name, color, icon }
    },
    redirectUrl,
    "content": content[] {
      _key,
      title,
      icon,
      "blocks": blocks[] {
        ${contentBlockFields}
      }
    }
  }
`);

export type BlockText = {
  _type: "blockText";
  _key: string;
  body: unknown[] | null;
};

/** Des outils au fil d'une phrase, dans le Portable Text d'un blockText. */
export type InlineToolsValue = {
  _type: "inlineTools";
  _key: string;
  tools: ToolItem[] | null;
};

export type MediaItem = {
  _key: string;
  mediaType: "image" | "video" | "embed" | null;
  imageUrl: string | null;
  imageRef: string | null;
  imageAlt: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  imageHotspot: { x: number; y: number; width: number; height: number } | null;
  imageCrop: { top: number; bottom: number; left: number; right: number } | null;
  videoFileUrl: string | null;
  videoUrl: string | null;
  caption: string | null;
  embedProvider: "figma" | "youtube" | "vimeo" | "lottie" | "codesandbox" | "other" | null;
  embedUrl: string | null;
  embedScrollable: boolean | null;
  embedScrollFactor: number | null;
  link: string | null;
  /** Carrousel : texte sous la légende */
  description?: string | null;
};

export type BlockMedia = {
  _type: "blockMedia";
  _key: string;
  /** Carrousel : titre en haut à gauche, en face des flèches */
  title?: string | null;
  /** "row" : tous les médias sur une ligne, même hauteur. Sinon, mise en page auto. */
  layout?: "auto" | "row" | "carousel" | null;
  items: MediaItem[] | null;
};

export type CardItem = {
  _key: string;
  icon: string | null;
  value: string | null;
  unit: string | null;
  title: string | null;
  description: unknown[] | null; // portable text (bold/italic)
  color: string | null;
};

export type BlockCard = {
  _type: "blockCard";
  _key: string;
  items: CardItem[] | null;
  caption: string | null;
};

export type FeatureItem = {
  _key: string;
  title: string | null;
  description: unknown[] | null; // portable text
  shortcuts: string[] | null;
  imageUrl: string | null;
  imageRef: string | null;
  imageAlt: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  imageHotspot: { x: number; y: number; width: number; height: number } | null;
  imageCrop: { top: number; bottom: number; left: number; right: number } | null;
  videoFileUrl: string | null;
  link: string | null;
};

export type BlockFeatures = {
  _type: "blockFeatures";
  _key: string;
  items: FeatureItem[] | null;
};

export type BlockQuote = {
  _type: "blockQuote";
  _key: string;
  quote: string;
  author: string | null;
  authorRole: string | null;
  avatarUrl: string | null;
};

export type BlockCallout = {
  _type: "blockCallout";
  _key: string;
  variant: "insight" | "warning" | "tip" | "result" | null;
  title: string | null;
  body: string | null;
};

export type BlockIntegration = {
  _type: "blockIntegration";
  _key: string;
  provider: "figma" | "youtube" | "vimeo" | "lottie" | "codesandbox" | "other" | null;
  url: string | null;
  caption: string | null;
};

export type Block =
  | BlockText
  | BlockMedia
  | BlockCard
  | BlockFeatures
  | BlockQuote
  | BlockCallout
  | BlockIntegration;

export type ContentSection = {
  _key: string;
  title: string | null;
  icon: string | null;
  blocks: Block[] | null;
};

export type Mate = {
  _key: string;
  person: {
    _id: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    linkedinUrl: string | null;
  };
  roles: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
};

export type ProjectDetail = {
  _id: string;
  title: string;
  slug: string;
  thumbnailRef: string | null;
  organisation: { name: string; logoUrl: string | null } | null;
  startDate: string | null;
  endDate: string | null;
  tags: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
  roles: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
  mates: Mate[] | null;
  redirectUrl: string | null;
  content: ContentSection[] | null;
};

export const allProjectSlugsQuery = defineQuery(`
  *[_type == "project"] { "slug": slug.current }
`);

// ─── Artifacts (canvas /play) ─────────────────────────────────────────────────

/**
 * Tous les artifacts qui portent au moins un média de galerie exploitable
 * (image déjà uploadée, ou vidéo — fichier uploadé ou lien externe), dans
 * l'ordre manuel — le canvas les affiche tous.
 *
 * Le premier média valide de la galerie est retenu, qu'il soit image ou
 * vidéo. Avant, le filtre s'arrêtait à `galleryImage` : tout artifact dont la
 * galerie ne contenait QUE des vidéos en sortait entièrement (4 des 9
 * artifacts de la prod au moment d'écrire ceci) — c'était le bug rapporté («
 * ça bug » côté vidéo), pas une limitation du rendu lui-même.
 *
 * Comme pour l'ancien filtre image seule, on va jusqu'à `defined(...)` sur
 * chaque branche plutôt que de garder les champs nullables : un `galleryImage`
 * sans asset uploadé, ou un `galleryVideo` sans fichier NI lien externe, n'a
 * de toute façon rien à afficher. `resolveArtifactMedia` (côté Next.js,
 * `artifact-media.ts`) fait le départ entre les deux formes possibles du
 * résultat.
 */
export const playArtifactsQuery = defineQuery(`
  *[_type == "artifact" && count(gallery[
    (_type == "galleryImage" && defined(image.asset)) ||
    (_type == "galleryVideo" && (defined(file.asset) || defined(url)))
  ]) > 0] | order(orderRank) {
    _id,
    title,
    "slug": slug.current,
    "mediaCount": count(gallery[
      (_type == "galleryImage" && defined(image.asset)) ||
      (_type == "galleryVideo" && (defined(file.asset) || defined(url)))
    ]),
    "media": gallery[
      (_type == "galleryImage" && defined(image.asset)) ||
      (_type == "galleryVideo" && (defined(file.asset) || defined(url)))
    ][0] {
      _type,
      "imageRef": image.asset._ref,
      "imageWidth": image.asset->metadata.dimensions.width,
      "imageHeight": image.asset->metadata.dimensions.height,
      "videoRef": file.asset._ref,
      "videoUrl": url
    },
    "gallery": gallery[] {
      _key,
      _type,
      caption,
      alt,
      "imageRef": image.asset._ref,
      "imageUrl": image.asset->url,
      "imageWidth": image.asset->metadata.dimensions.width,
      "imageHeight": image.asset->metadata.dimensions.height,
      "videoRef": file.asset._ref,
      "videoUrl": coalesce(file.asset->url, url)
    }
  }
`);

export type PlayArtifact = {
  _id: string;
  title: string;
  slug: string;
  /**
   * Nombre de médias exploitables de la galerie (mêmes critères que le filtre
   * ci-dessus) : c'est le nombre de cartes que la pile de l'artifact boucle,
   * affiché dans la pastille au survol.
   */
  mediaCount: number;
  media: {
    _type: "galleryImage" | "galleryVideo";
    imageRef: string | null;
    imageWidth: number | null;
    imageHeight: number | null;
    videoRef: string | null;
    videoUrl: string | null;
  };
  gallery?: ArtifactGalleryItem[] | null;
};

/** Composition posée à la main dans /play/edit (singleton, cf. `play-composition.ts`). */
export const playCompositionQuery = defineQuery(`
  *[_id == "playComposition"][0] {
    size,
    "items": items[] {
      _key,
      "artifactId": artifact._ref,
      x,
      y,
      scale,
      rotation
    },
    dots
  }
`);

export const artifactDetailQuery = defineQuery(`
  *[_type == "artifact" && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    description,
    link,
    "organisation": organisation->{ name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    startDate,
    endDate,
    "tags": tags[]-> {
      _id,
      name,
      color,
      icon
    },
    "contributors": contributors[] {
      _key,
      "roles": roles[]->{ _id, name, color, icon },
      "person": person-> {
        _id,
        firstName,
        lastName,
        pseudo,
        "avatarUrl": avatar.asset->url,
        linkedinUrl
      }
    },
    "roles": roles[]->{ _id, name, color, icon },
    "gallery": gallery[] {
      _key,
      _type,
      caption,
      alt,
      "imageRef": image.asset._ref,
      "imageUrl": image.asset->url,
      "imageWidth": image.asset->metadata.dimensions.width,
      "imageHeight": image.asset->metadata.dimensions.height,
      "videoRef": file.asset._ref,
      "videoUrl": coalesce(file.asset->url, url)
    }
  }
`);

export const allArtifactSlugsQuery = defineQuery(`
  *[_type == "artifact" && defined(slug.current)] {
    "slug": slug.current
  }
`);

export type ArtifactGalleryItem = {
  _key: string;
  _type: "galleryImage" | "galleryVideo";
  caption?: string | null;
  alt?: string | null;
  imageRef?: string | null;
  imageUrl?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  videoRef?: string | null;
  videoUrl?: string | null;
};

export type ArtifactDetail = {
  _id: string;
  title: string;
  slug: string;
  description?: string | null;
  link?: string | null;
  organisation?: { name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  startDate?: string | null;
  endDate?: string | null;
  tags?: Array<{
    _id: string;
    name: string;
    color: string | null;
    icon: string | null;
  }> | null;
  contributors?: Array<{
    _key: string;
    roles?: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
    person: {
      _id: string;
      firstName: string;
      lastName: string;
      pseudo?: string | null;
      avatarUrl?: string | null;
      linkedinUrl?: string | null;
    };
  }> | null;
  roles?: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
  gallery: ArtifactGalleryItem[];
};

// ─── Profile (Info page) ──────────────────────────────────────────────────────

export const profileQuery = defineQuery(`
  *[_type == "profile"][0] {
    firstName,
    lastName,
    pseudo,
    jobTitle,
    bio,
    "stories": stories[] {
      _key,
      _type,
      // GIFs lose their animation the moment any transform param hits
      // Sanity's image pipeline, so serve those untouched (original file)
      // and only resize/reformat everything else.
      "imageUrl": select(
        image.asset->extension == "gif" => image.asset->url,
        image.asset->url + "?w=900&q=85&auto=format"
      ),
      "paletteDominant": image.asset->metadata.palette.dominant.background,
      "paletteVibrant": coalesce(
        image.asset->metadata.palette.vibrant.background,
        image.asset->metadata.palette.lightVibrant.background,
        image.asset->metadata.palette.muted.background
      ),
      "paletteDarkVibrant": coalesce(
        image.asset->metadata.palette.darkVibrant.background,
        image.asset->metadata.palette.darkMuted.background,
        image.asset->metadata.palette.dominant.background
      ),
      alt,
      caption,
      "videoFileUrl": file.asset->url,
      url,
      shareUrl,
      username,
      address,
      label,
      icon,
      "backgroundUrl": background.asset->url + "?w=640&q=80&auto=format",
      "games": games[]{
        name,
        url,
        "imageUrl": image.asset->url + "?w=600&q=85&auto=format"
      },
      value,
      tagline,
      cardTitle,
      "items": items[defined(name)] {
        _key,
        name,
        note,
        url,
        affiliateUrl,
        "logoUrl": logo.asset->url + "?w=240&h=240&fit=max&auto=format"
      }
    },
    "socials": socials[defined(platform) && defined(url)]{ _key, platform, url, side }
  }
`);

export type FavoriteItem = {
  _key: string;
  name: string;
  note: string | null;
  url: string | null;
  affiliateUrl: string | null;
  logoUrl: string | null;
};

export type ProfileStory =
  | {
      _key: string;
      _type: "storyPhoto";
      imageUrl: string | null;
      alt: string | null;
      caption: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyVideo";
      videoFileUrl: string | null;
      url: string | null;
      caption: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyAppleMusic";
      url: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyStrava";
      shareUrl: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyGithub";
      username: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyAppleMaps";
      address: string | null;
      label: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      // Legacy item: rendered as the Valorant trailer video.
      _type: "storyValorant";
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyVideoGames";
      backgroundUrl: string | null;
      games:
        | { name: string | null; url: string | null; imageUrl: string | null }[]
        | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyLetterboxd";
      username: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyBgg";
      username: string | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyFavoriteApps" | "storyFavoriteFoundries" | "storyFavoriteBrands";
      items: FavoriteItem[] | null;
      cardTitle: string | null;
      icon: string | null;
    }
  | {
      _key: string;
      _type: "storyFact";
      icon: string | null;
      label: string | null;
      value: string | null;
      imageUrl: string | null;
      paletteDominant: string | null;
      paletteVibrant: string | null;
      paletteDarkVibrant: string | null;
      tagline: string | null;
    };

export type Profile = {
  firstName: string;
  lastName: string;
  pseudo: string | null;
  jobTitle: string | null;
  bio: string | null;
  stories: ProfileStory[] | null;
  socials: ProfileSocial[] | null;
};

export type SocialPlatform = "linkedin" | "github" | "figma";

// The platforms the Info page knows how to show; they appear in the order of
// the entries in Sanity. Lives here (not in the "use client" SocialPill) so the
// server page reads the real array instead of a client reference.
export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  "linkedin",
  "github",
  "figma",
];

export type ProfileSocial = {
  _key: string;
  platform: SocialPlatform;
  url: string;
  side: "left" | "right" | null;
};

export const experiencesQuery = defineQuery(`
  *[_type == "experience"] | order(orderRank) {
    _id,
    title,
    "contractType": contractType->{ name },
    "organisation": organisation->{ _id, name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    "roles": roles[]->{ _id, name, color, icon },
    startDate,
    endDate,
    description
  }
`);

export type ExperienceItem = {
  _id: string;
  title: string;
  contractType: { name: string } | null;
  organisation: { _id: string; name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  roles: Array<{ _id: string; name: string; color: string | null; icon: string | null }> | null;
  startDate: string | null;
  endDate: string | null;
  /** Portable Text (paragraphs, bold/italic, links) */
  description: unknown[] | null;
};

export const educationQuery = defineQuery(`
  *[_type == "education"] | order(orderRank) {
    _id,
    title,
    "organisation": organisation->{ _id, name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    startDate,
    endDate,
    description
  }
`);

export type EducationItem = {
  _id: string;
  title: string;
  organisation: { _id: string; name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  startDate: string | null;
  endDate: string | null;
  /** Portable Text (paragraphs, bold/italic, links) */
  description: unknown[] | null;
};

export const volunteerQuery = defineQuery(`
  *[_type == "volunteer"] | order(orderRank) {
    _id,
    title,
    "organisation": organisation->{ name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    startDate,
    endDate,
    description
  }
`);

export type VolunteerItem = {
  _id: string;
  title: string;
  organisation: { name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  startDate: string | null;
  endDate: string | null;
  /** Portable Text (paragraphs, bold/italic, links) */
  description: unknown[] | null;
};

export const sideProjectsQuery = defineQuery(`
  *[_type == "sideProject"] | order(orderRank) {
    _id,
    title,
    "organisation": organisation->{ name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    url,
    startDate,
    endDate,
    description
  }
`);

export type SideProjectItem = {
  _id: string;
  title: string;
  organisation: { name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  url: string | null;
  startDate: string | null;
  endDate: string | null;
  /** Portable Text (paragraphs, bold/italic, links) */
  description: unknown[] | null;
};

// Tous les outils, dans l'ordre manuel du Studio (le nom départage les outils
// pas encore classés).
export const toolsQuery = defineQuery(`
  *[_type == "tool"] | order(orderRank asc, name asc) {
    _id,
    name,
    "logoUrl": logo.asset->url + "?w=96&q=90&auto=format",
    url,
    referral
  }
`);

export type ToolItem = {
  _id: string;
  name: string;
  logoUrl: string | null;
  url: string | null;
  referral: boolean | null;
};

// Les groupes d'outils, dans l'ordre manuel du Studio, chacun avec les outils
// qui l'ont choisi, dans l'ordre manuel des outils.
export const toolGroupsQuery = defineQuery(`
  *[_type == "toolGroup"] | order(orderRank asc) {
    _id,
    name,
    color,
    "tools": *[_type == "tool" && group._ref == ^._id] | order(orderRank asc, name asc) {
      _id,
      name,
      "logoUrl": logo.asset->url + "?w=96&q=90&auto=format",
      url,
      referral
    }
  }
`);

export type ToolGroupItem = {
  _id: string;
  name: string;
  color: string | null;
  tools: ToolItem[] | null;
};

export const awardsQuery = defineQuery(`
  *[_type == "award"] | order(orderRank) {
    _id,
    title,
    "organisation": organisation->{ name, websiteUrl, "logoUrl": logo.asset->url + "?w=96&q=90&auto=format" },
    date,
    description
  }
`);

export type AwardItem = {
  _id: string;
  title: string;
  organisation: { name: string; websiteUrl: string | null; logoUrl: string | null } | null;
  date: string | null;
  /** Portable Text (paragraphs, bold/italic, links) */
  description: unknown[] | null;
};
