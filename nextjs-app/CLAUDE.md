@AGENTS.md

# oré — Next.js App

## Structure

```
src/
├── app/
│   ├── layout.tsx                  # Fonts, ActionBarProvider, ActionBar
│   ├── page.tsx                    # Redirect → /work
│   ├── work/page.tsx               # Grille projets (3 cols)
│   ├── work/[slug]/page.tsx        # Page projet (server component)
│   ├── work/[slug]/project-page-client.tsx  # Passe le projet à l'ActionBar
│   ├── play/page.tsx
│   └── info/page.tsx
├── components/
│   ├── ui/                         # shadcn — ne pas éditer manuellement
│   ├── action-bar.tsx              # Barre de nav flottante (client)
│   └── project-card.tsx            # Card grille work
├── contexts/
│   └── action-bar-context.tsx      # État ActionBar : "nav" | "project"
├── sanity/
│   ├── client.ts · env.ts · queries.ts
└── lib/
    ├── utils.ts                    # cn()
    └── sanity-utils.ts             # fileRefToUrl(), isVideoRef()
```

## Conventions

- Server components par défaut — `"use client"` uniquement si hooks/events/context
- Next.js 16 : `await params` avant tout autre `await` dans les pages
- ISR : `export const revalidate = 60` sur les pages data-fetching
- **Jamais de composant custom si shadcn en a un** — toujours vérifier d'abord
- Ajouter un composant shadcn : `pnpm dlx shadcn@latest add <component>`
- Icons : imports nommés depuis `@hugeicons/core-free-icons`
- Tailwind : pas de valeurs px en dur, mobile-first, couleurs via CSS variables

## Patterns clés

### Thumbnail Sanity
Les thumbnails sont de type `file` (pas `image`). Toujours utiliser :
```ts
import { fileRefToUrl, isVideoRef } from "@/lib/sanity-utils";
const url = fileRefToUrl(project.thumbnailRef);
```

### ActionBar
Deux modes : `"nav"` (par défaut) et `"project"` (page projet).
Pour passer en mode projet, placer dans la page :
```tsx
<ProjectPageClient title={project.title} redirectUrl={project.redirectUrl} />
```
Le cleanup (retour en mode nav) se fait automatiquement au unmount.

### Fetches Sanity typés
```ts
const projects = await client.fetch<ProjectListItem[]>(projectsListQuery);
const project  = await client.fetch<ProjectDetail | null>(projectDetailQuery, { slug });
```

### /play — playground de PNG
- Un plan infini de PNG détourés posés dans `/play/edit`, en DOM et CSS (WebGL seulement pour la vague de survol, plus de panneau
  `/play#debug`). Au clic, zoom sur le PNG, qui passe à gauche (en haut sur mobile) ; ses infos arrivent à
  droite (en bas), dans un side panel. Pas de trait entre les deux (retiré à la demande d'oré), pas de galerie, pas de pile de cartes, rien à charger au clic :
  les infos sont dans `playArtifactsQuery`.
- Fichiers (`src/components/play/`) :
  - `play-scene.ts` : calcule la scène sur le serveur (composition, ou placement auto si elle est vide) ;
  - `play-engine.ts` : tout le mouvement, une seule boucle, aucun état React par image. Les réglages de
    sensation (ressorts, durées, zoom) sont dans `PLAY_TUNING`, en haut du fichier ;
  - `play-frame.ts` : où vont le PNG et le side panel selon la taille d'écran ;
  - `alpha-map.ts` : la découpe du PNG, pour que survol et clic suivent le dessin et non
    son rectangle ;
  - `Playground.tsx`, `PlaySticker.tsx`, `PlayPanel.tsx` : le rendu ; styles `.play-*` dans `globals.css`.
- Le PNG vient du champ Sanity `artifact.playImage`. Sans lui, le premier média de la galerie s'affiche en
  carte à coins arrondis (`resolveArtifactMedia`).
- Survol : une vague blanche lumineuse, à peine irisée, traverse le visuel du bas gauche vers le haut droit
  (`hover-wave.ts`, réglages `HOVER_WAVE`), et il grossit de 4,5 % sans rebond. C'est l'ancien survol des cartes,
  repris à l'identique à la demande d'oré : pas d'arc-en-ciel saturé, pas de rebond, pas d'ombre. Un petit canvas
  WebGL redessine le visuel le temps du passage (mélange en lumière linéaire, impossible en CSS).
- Taille des visuels à l'écran : `PLAY_TUNING.camera.zoom` (0.42 ; `zoomPhone`, 0.3, sur
  téléphone). oré les veut petits ; la composition de
  l'éditeur ne change pas avec ce réglage, l'écart des points non plus (`DOTS_ZOOM`).
- Dispersion : `SPREAD` (`play-scene.ts`, 1.4) écarte les visuels par rapport à ce qui est posé dans
  `/play/edit`, sans toucher à la composition enregistrée ni aux tailles.
- Side panel à droite, collé aux bords droit et bas (feuille basse sur mobile), fond blanc avec un halo aux
  couleurs du PNG ouvert (`panelHalo`). Pas de défilement dans le side panel : un contenu trop long rétrécit pour
  tenir (`MIN_ZOOM`). Seule la feuille basse du mobile défile.
- Ouverture : un seul ressort (`focus.p`) pilote zoom, position et rotation. Fermer en pleine ouverture
  repart de l'état courant et revient exactement à la vue d'avant. Fermeture : Échap ou bouton retour de la
  barre, ou clic à côté du PNG et du panneau (demandé par oré le 2026-12-26). Le PNG ouvert se laisse tirer comme un élastique.
- Le plan n'est une couche GPU (`will-change`) que pendant un déplacement : sinon les PNG resteraient flous
  après un zoom.
- Fondus blancs sur les bords : `.play-fade`, largeur `edgeFade` ; ils s'allègent quand un PNG est ouvert.
- Dézoom en mouvement : lié au retard de la caméra sur sa cible (`camera-dezoom.ts`), jamais à une vitesse
  lissée à part.
- Le plan vit dans le layout (`PlayHost.tsx`) : monté à la première visite, puis gardé (invisible, boucle
  arrêtée). Il joue sa propre entrée et sortie (`page-presence.ts`) : les PNG poppent du centre vers les bords.
- `prefers-reduced-motion` : ni vague, ni rebond, ni flottement ; l'ouverture est immédiate.
- Composition : posée à la main dans `/play/edit` (`components/play/editor/`), un grand carré où chaque
  artifact a position, échelle et rotation (degrés, sens horaire ; y vers le haut), répété en tuiles. Stockée
  dans le singleton Sanity `playComposition`, avec le fond de points. La sauvegarde passe par
  `POST /api/play-composition`, qui demande `SANITY_API_WRITE_TOKEN` (token Sanity Editor) et
  `PLAY_EDITOR_PASSWORD` ; sans eux, brouillon local et export JSON. L'échelle 1 = le gabarit du placement
  auto (`BASE_MAX_WIDTH` × `BASE_MAX_HEIGHT`).
- DA « Pixels » (`src/lib/da.ts`) : des carrés unis à coins à peine adoucis (`DA_RADIUS`, `--da-radius`), une
  couleur par pixel, sans flou. Elle sert au loader (`PlayLoader`, grille grise balayée par une vague), à la
  pastille « play » de la nav (`PlayPillPixels`, **grise** : oré la veut en niveaux de gris), à la traînée du
  curseur et aux pixels du coin du panneau (`PanelPixels`, aux couleurs du PNG ouvert).
- En production (`VERCEL_ENV === "production"`, donc aurelienlouvel.space seulement), `/play` affiche
  « build in progress » à la place de la scène (`app/play/page.tsx`) ; le staging, les previews et le dev
  gardent /play entier. Retirer ce garde quand /play est prêt à sortir. Sous le texte, `BuildProgress` : un
  champ aéré de 18 × 5 cases, pixels arrondis à 30 %, dans une silhouette irrégulière tirée à chaque passage
  (pas un rectangle) (DA de la pastille play : 40 à 60 % des cases portent un pixel gris très peu
  opaque, les autres restent blanches) mi-progress mi-loader, qui se remplit de gauche à droite (front vif,
  traîne qui retombe et scintille) avec un front tiré au hasard (motif « scatter », « columns », « diagonal » ou « rows », largeur et
  rythme aléatoires), une vague sur les pixels allumés, puis se vide et repart sur un nouveau tirage.
- Pas de main (pointer) sur /play : la flèche partout, liens et boutons compris (`globals.css`). Le curseur est
  dessiné par `PlayCursor` (incliné selon la vitesse, grossit au survol, rétrécit au clic), en portail dans
  `<body>` pour passer devant l'ActionBar. `html[data-play]` limite ces curseurs à /play.
