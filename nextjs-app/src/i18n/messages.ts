import type { Locale } from "./locale";

/**
 * Les textes de l'interface. Le contenu qui vient de Sanity se traduit dans
 * `content.<langue>.json`, pas ici.
 */
const en = {
  nav: {
    label: "Main",
    work: "work",
    play: "play",
    info: "info",
    contact: "let's chat",
    copied: "email copied ;)",
    back: "Go back",
    visit: "visit",
  },
  language: "Language",
  /** Écrit dans le titre de l'onglet (`AnimatedTitle`). */
  available: "available for work",
  work: {
    outro: "that’s all for now, more soon ;)",
  },
  project: {
    role: "role",
    roles: "roles",
    mates: "mates",
    timeline: "timeline",
    duration: "duration",
    present: "Present",
    close: "Close project",
    copyLink: "Copy link",
    linkCopied: "link copied ;)",
    linkNotCopied: "couldn’t copy the link",
    contents: "Table of contents",
    readingTime: (minutes: number) => `${minutes} min read`,
  },
  info: {
    comingSoon: "info — coming soon",
    experience: "Experience",
    sideProjects: "Side projects",
    education: "Education",
    volunteer: "Volunteer",
    awards: "Awards",
    skills: "Skills",
    tools: "Tools",
    resume: "download my resume",
    newTab: "(opens in a new tab)",
  },
  stories: {
    next: "Next story",
    location: "Location",
    music: "Music",
    movies: "Movies",
    boardGames: "fav board games",
    videoGames: "fav video games",
    videoGame: "fav video game",
    fact: "Fact",
    activity: "Activity",
    latestActivity: "Latest activity",
    photo: "Photo",
    video: "Video",
    code: "Code",
    apps: "Apps",
    brands: "Brands",
    foundries: "Favorite foundries",
    explicit: "Explicit",
    previousTrack: "Previous track",
    nextTrack: "Next track",
  },
  callout: {
    insight: "insight",
    warning: "warning",
    tip: "tip",
    result: "result",
  },
  scrollEmbed: "Scroll the mockup",
  buildInProgress: "build in progress",
};

export type Messages = typeof en;

const fr: Messages = {
  nav: {
    label: "Principale",
    work: "projets",
    play: "play",
    info: "infos",
    contact: "discutons",
    copied: "e-mail copié ;)",
    back: "Retour",
    visit: "visiter",
  },
  language: "Langue",
  available: "disponible",
  work: {
    outro: "c’est tout pour l’instant, la suite arrive ;)",
  },
  project: {
    role: "rôle",
    roles: "rôles",
    mates: "équipe",
    timeline: "période",
    duration: "durée",
    present: "Aujourd’hui",
    close: "Fermer le projet",
    copyLink: "Copier le lien",
    linkCopied: "lien copié ;)",
    linkNotCopied: "copie impossible",
    contents: "Table des matières",
    readingTime: (minutes) => `${minutes} min de lecture`,
  },
  info: {
    comingSoon: "infos — bientôt",
    experience: "Expérience",
    sideProjects: "Side projects",
    education: "Formation",
    volunteer: "Bénévolat",
    awards: "Prix",
    skills: "Compétences",
    tools: "Outils",
    resume: "télécharger mon CV",
    newTab: "(s’ouvre dans un nouvel onglet)",
  },
  stories: {
    next: "Story suivante",
    location: "Lieu",
    music: "Musique",
    movies: "Films",
    boardGames: "jeux de société préférés",
    videoGames: "mes jeux vidéo préférés",
    videoGame: "mon jeu vidéo préféré",
    fact: "Info",
    activity: "Activité",
    latestActivity: "Dernière activité",
    photo: "Photo",
    video: "Vidéo",
    code: "Code",
    apps: "Apps",
    brands: "Marques",
    foundries: "Fonderies préférées",
    explicit: "Paroles explicites",
    previousTrack: "Morceau précédent",
    nextTrack: "Morceau suivant",
  },
  callout: {
    insight: "insight",
    warning: "attention",
    tip: "astuce",
    result: "résultat",
  },
  scrollEmbed: "Faire défiler la maquette",
  buildInProgress: "en construction",
};

const MESSAGES: Record<Locale, Messages> = { en, fr };

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}
