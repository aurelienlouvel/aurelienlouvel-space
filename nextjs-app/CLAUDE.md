@AGENTS.md

# oré — Next.js App

## Structure

```
src/
├── app/
│   ├── (en)/                       # Anglais, sans préfixe : /work, /play, /info (+ /play/edit)
│   ├── (fr)/fr/                    # Français : /fr/work, /fr/play, /fr/info
│   └── api/
├── i18n/                           # Langues : URL, textes d'interface, traductions du contenu
├── components/
│   ├── pages/                      # Le contenu des pages, partagé par toutes les langues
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
- Gris : `zinc` partout, comme la barre d'action (fond `zinc-50`, texte `zinc-600`, actif `zinc-950`), jamais `stone`,
  `gray` ni `neutral`. Seule exception : les fonds volontairement teintés des médias et des story cards.
- Tailwind : pas de valeurs px en dur, mobile-first, couleurs via CSS variables

## Patterns clés

### Langues (français / anglais)

- Une route de `app/(en)` ou `app/(fr)/fr` ne contient que son enveloppe (metadata, `revalidate`, la langue) ;
  la page elle-même est dans `components/pages/` et reçoit `locale`. Toute nouvelle page a donc deux enveloppes.
- Chaque langue a son layout racine (`<html lang>` juste au rendu serveur, `RootShell` pour le reste) : changer
  de langue recharge la page.
- Au changement de langue, les textes passent en skeleton, qu'un reflet traverse le temps du
  chargement, puis reviennent traduits (`lib/language-swap.ts`, et `language-swap-boot.ts` pour les scripts en
  ligne qui redessinent le skeleton avant React).
  L'endroit de lecture est gardé. Sans animation : `/play` et `prefers-reduced-motion`. Un écran de
  chargement porte `data-loading`, pour que l'animation attende le vrai contenu. Un élément qui entre en
  animation au chargement porte `data-animated-item` et saute son entrée si `isLanguageSwapping()`, sinon
  la page traduite se vide avant de réapparaître.
- Une URL sans préfixe s'ouvre dans la langue choisie (cookie `locale`), sinon celle du navigateur : `/` dans
  `app/(en)/page.tsx`, les autres pages dans `src/proxy.ts`. Une URL qui a son préfixe le garde.
- Un seul sélecteur, le même sur toutes les pages : `nav/LanguageMenu`, un bouton à contour fin (globe, langue
  en toutes lettres, chevron) en bas à droite, à la fin de chaque page (`PageShell`) et jamais fixe à l'écran, qui ouvre une carte au
  clic. oré a refusé d'autres formes : rien sur le logo, ni couleur ni police au choix.
- En face, en bas à gauche : le copyright (`layout/Copyright`), à la fin de chaque page lui aussi, l'année calculée.
  Les deux sont tout en bas, plus bas que l'ActionBar : à 12 px du bord, 20 px dès `xl`.
  Sur téléphone (sous `sm`), ils s'empilent au centre à 56 px au-dessus de l'ActionBar, le copyright puis la langue.
  Le sélecteur reste hors de l'animation de changement de langue (`data-language-menu`).
- Textes d'interface : `i18n/messages.ts` (`useMessages()` côté client, `getMessages(locale)` côté serveur),
  jamais en dur dans un composant.
- Contenu Sanity : écrit en anglais, traduit par `localize(data, locale)` avec `i18n/content.fr.json`, qui associe
  chaque texte anglais exact à sa traduction. **Un texte modifié dans Sanity repasse en anglais sur /fr** tant que
  sa ligne n'est pas mise à jour ici. Les passages en gras ou en lien sont entourés de `<n>…</n>`, `n` étant leur
  rang dans le bloc (voir `i18n/content.ts`).
  Exception : la bio a ses deux langues dans Sanity (`bio` et `bioFr`), lues par `localizedBio(profile, locale)`.
- Ton du français : « vocabulaire de designer ». Phrases réécrites et non calquées sur l'anglais, « on » plutôt que
  « nous », lecteur tutoyé, mots du métier gardés en anglais (users, pain point, discovery, upload, bulk actions, specs).
- Liens internes : `localizePath("/work", locale)` ; comparer un chemin : `stripLocale(usePathname())`.

### Thumbnail Sanity

Les thumbnails sont de type `file` (pas `image`). Toujours utiliser :

```ts
import { fileRefToUrl, isVideoRef } from "@/lib/sanity-utils";
const url = fileRefToUrl(project.thumbnailRef);
```

Sanity ne connaît pas les dimensions d'un `file` : `lib/thumbnail-placeholders.json` donne, par ref, la taille et la
couleur majoritaire de chaque visuel de la home, pour que la card soit à sa place et colorée avant le chargement.
`pnpm build` mesure tout seul les visuels
absents du JSON (`scripts/measure-thumbnails.mjs --missing`), donc à chaque déploiement, sans jamais bloquer le build.
Un thumbnail changé dans Sanity s'affiche sans place réservée jusqu'au déploiement suivant. Relancer le script sans
option et commiter le JSON évite de remesurer à chaque build.

### ActionBar

Deux modes : `"nav"` (par défaut) et `"project"` (page projet).
Pour passer en mode projet, placer dans la page :

```tsx
<ProjectPageClient title={project.title} redirectUrl={project.redirectUrl} />
```

Le cleanup (retour en mode nav) se fait automatiquement au unmount.

### Navigation d'une page projet

`src/components/project/` : la croix (`CloseProjectButton`, dans le layout pour s'afficher avant le contenu ; elle
partage `useCloseProject` avec la flèche de l'ActionBar), le lien à copier (`CopyLinkButton`), la table des matières (`TableOfContents`, un trait par
section titrée, avec les icônes des sections rendues côté serveur, absente sous deux titres et en mobile) et le temps de lecture (`ReadingTime`). Ancres, entrées et
calcul du temps (200 mots par minute + 10 s par média) sont dans `src/lib/sections.ts`.

### Fetches Sanity typés

```ts
const projects = await client.fetch<ProjectListItem[]>(projectsListQuery);
const project = await client.fetch<ProjectDetail | null>(projectDetailQuery, {
  slug,
});
```

### CV en PDF et en Word

- Le bouton de /info (`components/resume/ResumeDownload.tsx`) se transforme sur place en petite carte : aperçu de
  160 px, format, langue, téléchargement. C'est un seul conteneur gris qui grandit (ressort de la barre d'action) :
  le libellé tombe, le contenu de la carte arrive en scale. Pas de modale : la page ne bouge pas, un clic en dehors la retransforme en
  bouton. L'aperçu suit le format et la langue (`ResumePreview.tsx` : `pdfjs-dist` et `docx-preview`). Les quatre
  fichiers sont dessinés d'avance, quand le bouton approche de l'écran, chacun sur son calque : changer de choix ne
  charge rien, le nouveau calque arrive en fondu, du flou au net.
  Après chaque choix, une fausse génération courte (`GENERATE_MS`, 280 ms) : un reflet traverse l'aperçu flouté (classe
  `resume-sheen`). Rien sur le bouton download, qui reste actif (oré, 30/12). Pas de spinner ni de pastille sur l'image : oré les a refusés.
- `/aurelien-louvel-resume-en` et `/aurelien-louvel-cv-fr`, en `.pdf` et `.docx` (`lib/resume/path.ts`), sont des
  routes, pas des fichiers de `public/` : elles génèrent le CV depuis le contenu Sanity de /info, sans les stories
  (`revalidate` = 60). `lib/resume/data.ts` choisit le contenu, puis `ResumeDocument.tsx` (`@react-pdf/renderer`) et
  `word.ts` (`docx`) le mettent en page, en A4 sur 1 page aujourd'hui. Un changement de mise en page se fait dans les deux.
- Une section ajoutée à /info s'ajoute aussi dans `data.ts`. Ville, langues et skills ne sont pas dans Sanity : ils
  sont en haut de `data.ts`.
- Descriptions sans listes dans le schéma : un paragraphe dont chaque ligne commence par « • » devient une liste à puces
  (`rich-text.ts`).
- Le PDF ne lit ni la police variable, ni WebP, ni SVG : graisses fixes dans `lib/resume/fonts/`, logos demandés à
  Sanity en PNG. Le Word est en Arial, présente partout, et ne contient que du texte (demande d'oré, 30/12) :
  ni portrait, ni logos d'organisations, ni logos de réseaux (écrits en liens). Ne pas y remettre d'image. `portrait.png` a ses coins arrondis dans l'image. Tout autre fichier lu sur le
  disque doit être listé dans `outputFileTracingIncludes`.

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
- Un seul média par projet (`resolveArtifactMedia`), dans cet ordre : le PNG du champ Sanity
  `artifact.playImage`, sinon l'objet choisi dans `play-objects.ts`, sinon le premier média de la galerie, en
  carte à coins arrondis.
- `PlayGallery.tsx` : dans le panneau, entre les tags et les infos, les vignettes du projet et deux flèches (clavier
  aussi), dès qu'il a deux visuels. Le choix remplace le visuel de gauche (`.play-slide`, posé dans l'exemplaire ouvert,
  sans toucher au zoom). La liste (`resolveExtraMedia`) : les `extras` de l'objet, puis la galerie Sanity, dont le premier média est sauté quand
  le visuel principal en est tiré, sauf `keepFirst` dans `play-objects.ts`.
- `play-objects.ts` : les choix d'oré du 2026-12-31, sans rien changer dans Sanity. Projets retirés de /play
  (`HIDDEN` : collection en disparition, JPO MMI, ËKO) et médias posés bord à bord dans un objet : iPhone
  (Strava, Unlock), timbre (Sourire dérobé), écran cathodique seul, sans meuble (Le Grand Crack, Période
  décès ; la borne d'arcade a été essayée puis écartée par oré). SUBLIME est recadré bord à bord, sans contour. Un objet = un
  cadre détouré percé d'un écran (`public/play/frame-*.webp`) + un média au format de l'écran
  (`public/play/`). Les vidéos des deux jeux (trois chacun, `extras`) sont de vraies parties, filmées dans les vrais
  jeux pilotés au joystick et aux boutons de la borne. Rien n'y est dessiné ni inventé (demande d'oré du 2027-01-02) :
  pour en refaire une, rejouer le jeu, jamais animer une image. La vague de survol recompose média et cadre dans un canvas (`HoverWave.paint`).
- « Game Jam Gobelins » (oré, 2027-01-02) : Le Grand Crack et Période décès ne font qu'un objet sur /play, leurs deux vidéos
  superposées et inclinées (`stack`, rendu par `Stack`). `withGameJam` réunit leurs fiches Sanity sans les changer ;
  l'objet prend la place du Grand Crack dans la composition. Dans la galerie, chaque vidéo donne à la barre d'action le
  titre et le lien de son jeu (`extras[].of`).
- Survol : une vague blanche lumineuse, à peine irisée, traverse le visuel du bas gauche vers le haut droit
  (`hover-wave.ts`, réglages `HOVER_WAVE`), et il grossit de 4,5 % sans rebond. C'est l'ancien survol des cartes,
  repris à l'identique à la demande d'oré : pas d'arc-en-ciel saturé, pas de rebond, pas d'ombre. Un petit canvas
  WebGL redessine le visuel le temps du passage (mélange en lumière linéaire, impossible en CSS).
- Taille des visuels à l'écran : `PLAY_TUNING.camera.zoom` (0.42 ; `zoomPhone`, 0.3, sur
  téléphone). oré les veut petits ; la composition de
  l'éditeur ne change pas avec ce réglage, l'écart des points non plus (`DOTS_ZOOM`).
- Dispersion : `SPREAD` (`play-scene.ts`, 1.3) écarte les visuels par rapport à ce qui est posé dans
  `/play/edit`, sans toucher à la composition enregistrée ni aux tailles.
- Side panel à droite, collé aux bords droit et bas (feuille basse sur mobile), fond blanc uni (le dégradé du
  coin bas droit a été retiré à la demande d'oré) avec quelques pixels au coin. Pas de défilement dans le side panel : un contenu trop long rétrécit pour
  tenir (`MIN_ZOOM`). Seule la feuille basse du mobile défile.
- Ouverture : un seul ressort (`focus.p`) pilote zoom, position et rotation. Fermer en pleine ouverture
  repart de l'état courant et revient exactement à la vue d'avant. Fermeture : Échap ou bouton retour de la
  barre, ou clic à côté du PNG et du panneau (demandé par oré le 2026-12-26). Le PNG ouvert se laisse tirer comme un élastique.
- Le plan n'est une couche GPU (`will-change`) que pendant un déplacement : sinon les PNG resteraient flous
  après un zoom.
- Visuel ouvert : ni survol ni vague, et un flottement à peine visible (`focus.float`, 2 px), demandés par oré.
- Liens et dates Dribbble de cinq projets : `withDribbble` (`play-objects.ts`), tant que Sanity n'en a pas.
- Pas de fondu ni de vignettage blanc sur les bords : retirés à la demande d'oré (2026-12-31).
- Badges : ombre d'autocollant en CSS (`data-shadow`), jamais dans l'image, sinon la vague de survol l'éclaire en rectangle.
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
  barre d'action (`nav/PillPixels.tsx`, tous les onglets sauf « let's chat », refusé par oré ; **gris** : des pixels
  s'allument au hasard derrière l'onglet actif, et une vague passe au survol) et aux pixels du coin du panneau (`PanelPixels`, aux couleurs du PNG ouvert).
- /play est public en production depuis le 2026-12-31 (demande d'oré) : plus de page « build in progress ».
- Curseur : celui du système, comme sur le reste du site, sans curseur dessiné ni traînée (retirés à la demande
  d'oré le 2026-12-30). La règle « flèche partout, main sur les liens externes » de `globals.css` vaut aussi ici.

### /play à plusieurs

- Demande d'oré (2027-01-02) : sur /play, curseurs des autres visiteurs, stickers à coller, commentaires. Tout le
  monde participe d'office sous le nom « anonymous » (`ANONYMOUS`) ; le pseudo est facultatif, toujours en minuscules
  et sans émojis (`cleanName` dans `protocol.ts`, appliqué à la frappe puis par le serveur). Vider le champ rend anonyme.
- Couleur au choix du visiteur : huit ronds tout faits (`COLOR_IDS`) ou une teinte de la réglette (`hue-<0 à 359>`),
  validés par `isVisitorColor` dans `protocol.ts`, valeurs dans `visitor-colors.ts` (`visitorStyle` pose `--visitor`).
  Tirée au hasard à la première visite, elle colore le curseur, le pseudo et les commentaires. Chaque élément posé
  garde la couleur du moment ; ceux d'avant ce champ sont bleus (`sanity-store.ts`).
- Barre : deux étages à toutes les tailles (demande d'oré), le playground en haut (`components/play/room/PlayBar.tsx`),
  la nav en bas, un trait entre les deux, en retrait des bords. À gauche, son pseudo, un crayon pour le changer, puis le rond de sa couleur
  (on reste dans la salle pendant qu'on écrit) ; à droite, les outils. Son propre curseur reste celui du système ; seul son pseudo le suit (`OwnCursor`).
- `play-room.ts` : l'état partagé entre la barre et le plan (`usePlayRoom`), et la connexion. Les positions des curseurs ne
  passent pas par React : elles vont droit au moteur (`moveCursor`).
- Serveur : `/api/play-room`, un WebSocket porté par la fonction Vercel (`upgradeWebSocket`), coupé toutes les 5 min puis
  rouvert par le navigateur. Protocole et limites dans `lib/play-room/protocol.ts`, règles dans `room.ts` (liens refusés,
  20 poses par 5 min et par adresse, 300 éléments affichés). Une salle par instance : deux instances ne
  partagent que le stockage.
- Stockage : documents Sanity `playMark` (`sanity-store.ts`, avec `SANITY_API_WRITE_TOKEN`), lisibles avec un token
  seulement. Le champ `space` sépare la production des previews et du staging. Supprimer un document dans le Studio le
  retire du site (30 s au plus pour qui arrive, à la prochaine reconnexion pour qui est déjà là).
- Positions en unités du plan, ramenées dans la tuile (`wrapToTile`) : un élément se répète avec elle, à la même place
  pour tous. Changer `SPREAD` ou la taille du carré dans `/play/edit` les décale par rapport aux PNG.
- Stickers dessinés en pixels dans `PixelSticker.tsx` ; en ajouter un = un dessin de 9 × 9 et son id dans `STICKER_IDS`.
- En local : `pnpm play-room`, puis `NEXT_PUBLIC_PLAY_ROOM_URL=ws://localhost:3001 pnpm dev` (gardé en mémoire, rien dans
  Sanity).
