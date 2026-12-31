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
  Les deux sont tout en bas, plus bas que l'ActionBar : à 8 px du bord, 12 px dès `xl`.
- Textes d'interface : `i18n/messages.ts` (`useMessages()` côté client, `getMessages(locale)` côté serveur),
  jamais en dur dans un composant.
- Contenu Sanity : écrit en anglais, traduit par `localize(data, locale)` avec `i18n/content.fr.json`, qui associe
  chaque texte anglais exact à sa traduction. **Un texte modifié dans Sanity repasse en anglais sur /fr** tant que
  sa ligne n'est pas mise à jour ici. Les passages en gras ou en lien sont entourés de `<n>…</n>`, `n` étant leur
  rang dans le bloc (voir `i18n/content.ts`).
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

### /play — DA « Pixels » et scène persistante

- DA commune (loader, nav, side panel, curseur, éclats) : `src/lib/da.ts` — des carrés unis et rien d'autre :
  une couleur par pixel, ni flou, ni verre translucide, ni bord fondu ; un pixel éteint est blanc. Coins à
  peine adoucis par défaut, 0.16 du côté (`DA_RADIUS` côté JS et shaders, `--da-radius: 16%` côté CSS,
  `da.pixelRadius` dans le debug : le curseur « coins arrondis » va de 0, carré net, à 0.5, rond). Le dégradé
  naît entre pixels voisins (`daGradientAt` : une fenêtre `DA_WINDOW` du spectre pastel à la fois, jamais
  tout le spectre).
  Ce que la DA anime :
  - la pastille « play » de la nav et le loader sont des champs de pixels très peu opaques, irisés : chaque
    pixel a le reflet de la vague de survol des cartes d'après sa place (`daIrid`, le même cosinus pastel que
    le shader d'`ArtifactPlane`), que `da.navIrid` et `da.loaderIrid` mêlent au gris neutre `rgb(24 24 27)`
    (1 = le reflet, 0 = gris). Ces reflets sont plus clairs que le gris et pèsent environ trois fois moins
    à opacité égale : `daIridGain` (jusqu'à `DA_IRID_GAIN`, 2) rend à l'opacité ce qu'ils perdent, sans
    les rendre opaques. La nav, elle, reste **grise** (oré la veut en niveaux
    de gris) : `nav/PillPixels.tsx`, sur tous les onglets, cases de 0.875rem,
    coupées par le cadre de la pastille. Onglet actif et survol
    des autres : des vagues de pixels traversent la pastille de gauche à droite sans arrêt, dans la matière de
    `BuildProgress` (seuils au hasard, front vif, traîne qui scintille ; une grille qui glisse d'un bloc a été
    refusée, comme tout effet sur « let's chat »). Les réglages `da.nav*` du debug n'agissent plus sur elle.
  - le loader (`PlayLoader`) : une grille de pixels **gris** sur tout l'écran (oré n'aime pas la version
    colorée : `da.loaderIrid` à 0 par défaut, le réglage reste) qu'une vague large et douce balaie en
    diagonale, en boucle (`ld-wave`, CSS pur : une cloche gaussienne échantillonnée, jouée en linéaire ;
    `da.loaderStrength` règle sa force) jusqu'à ce que la scène soit prête (`isReady`), puis fondu pendant
    que les cartes poppent. Ni barre, ni pourcentage. Il n'existe que pendant le chargement : recharger la
    page pour le revoir après un réglage.
  - au survol d'une carte, une bande blanche lumineuse la traverse (`ArtifactPlane`, réglage `waveGlow`) ;
    `waveIrid` la teinte d'un reflet irisé (0 = blanc pur, 1 = arc-en-ciel ; 0.2 par défaut, oré le veut discret).
  - les pixels du coin bas droit du panneau (`PanelPixels`) forment une forme tramée dans une grille de
    12 × 8 cases : un quart d'ellipse dense au coin, comparé à une matrice de Bayer, donc des pixels bien
    répartis plutôt qu'agglutinés. Gros et peu nombreux (≈ 22 allumés en moyenne à la densité par défaut,
    36 cases au plus). Les cases ne bougent jamais ; ce sont leur nombre et leurs couleurs qui vivent, par
    une boucle `requestAnimationFrame` qui écrit l'opacité et la couleur de chaque case seulement quand la
    valeur change (`pixelFrame`, `pixelRgb`) : le nombre monte et descend par une onde de densité partie
    du coin (`panelPixelFlux`, `panelPixelFluxPeriod`, `panelPixelRipple`), les couleurs glissent le long
    de la palette de la page (`panelPixelShift`, `panelPixelShiftPeriod`) et l'opacité respire
    (`panelPixelPulse`, `panelPixelPeriod`). Des cycles de 5 à 7 s, assez vifs pour se voir d'un coup
    d'œil (≈ 6 pixels qui naissent ou s'éteignent par seconde sur le champ entier) mais jamais de
    scintillement, puisque chaque case suit l'onde du coin avec son retard ; avec
    `prefers-reduced-motion` le champ reste figé à sa forme moyenne. Autres réglages : `panelPixelSize`,
    `panelPixelDensity`.
  - tant qu'un projet est ouvert, quelques pixels très discrets dérivent derrière la pile et donnent une
    atmosphère (`ShardField` en mode ambiant ; onglet Animation › « 8 Pixels de fond » : nombre, opacité,
    taille, dérive, vitesse, fondu). Ils démarrent quand la pile est en place, prennent les couleurs de la
    carte du dessus et s'effacent au retour. Leur rang, `AMBIENT_RENDER_ORDER` (50), les place devant la
    mosaïque et derrière toute la pile.
    Les couleurs du panneau viennent de la page ouverte, pas du spectre de la DA : `usePanelGradient`
    (`panel-gradient.ts`) mélange la palette des médias (`lib/dominant-color.ts`) selon le poids de chaque
    carte du deck, pour le halo derrière le panneau et, par `paletteRef` (réécrit à chaque image), pour ses
    pixels (le rose, le lilas et le ciel de la DA, `PANEL_FALLBACK`, ne servent que de repli ;
    `panelGradientIrid` ajoute de l'irisation au halo, 0 par défaut). Les éclats d'ouverture sont des carrés
    d'une couleur (celle de leur morceau d'image, ou le dégradé de la DA avec `tint`). Les coins des cartes
    restent lissés, légèrement (`CORNER_SMOOTHING` 0.12 côté shaders, `--da-corner-k` 1.2 côté CSS : un lissage
    fort fait paraître les coins moins arrondis ; `--radius` vaut 0.875rem). Réglages dans `/play#debug` ›
    Style › « Pixels et degrades » : les valeurs déjà enregistrées par le navigateur passent avant les
    défauts, d'où `STORAGE_KEY` (`PlayDebug.tsx`), qu'on incrémente quand les défauts d'un réglage existant
    changent exprès (un réglage nouveau n'en a pas besoin), et le bouton Reset.
- Retour de l'ouverture d'une carte (Échap ou bouton retour de la barre) : seule la carte du dessus de la pile
  à cet instant est gardée, et c'est elle qui se pose à la place de la tuile, là où elle en est (sa traction se
  relâche par `rewindPullRelease` : 0 = d'un coup, 8 par défaut) ; les autres cartes et le panneau s'effacent
  vite (`rewindLayerFade`). Quand ce n'est pas le premier média du projet, elle devient la couverture de la
  tuile (`TileCover`, `covers` dans `PlayCanvas.tsx`, gardée tant que la page n'est pas rechargée) : la tuile
  montre ce média rogné à son format comme `object-fit: cover` (`uMapScale` du shader, `setCoverScale` de
  `rounded-frame.ts`), et rouvrir le projet démarre la pile sur cette carte (`startPlayback(…, startDeck)`),
  avec des éclats d'ouverture rognés pareil (`ShardSource.mapRatio`). Partir sur le premier média redonne sa
  tuile d'origine : la couverture précédente s'efface (`onKeepCover(null)`). Le choix se fait une fois par
  retour, à sa première image (`coverDecidedRef`), et suppose la texture déjà chargée (`getSharedTexture`) :
  sinon, ou si `rewindKeepCover` est décoché, on retombe sur l'ancien retour où la carte se fond en douceur
  dans la tuile sans la remplacer (`keepOther`, `rewindLandMix`). Un second Échap en plein retour repart de
  l'état courant, sans rien dérouler. Deux façons (`rewindMode`) : « clean » (par défaut) fait glisser chaque
  grandeur (caméra, carte, mosaïque) vers son repos, avec un décalage réglable (`rewindStagger`) ; « film »
  rejoue l'ouverture à l'envers (`rewindCalm` étouffe la vague, la torsion et les éclats qui reviendraient,
  1 = aucun). Durée et courbe : `rewindDuration`, `rewindEasing` (onglet Animation › « 7 Retour »). Pendant
  qu'un projet est ouvert, les cartes derrière celle du dessus sont désaturées (`stackSaturation`, 0.45 ;
  1 = couleurs d'origine).
- Changer de carte dans un projet ouvert (`stepDeckPull`, `onWheel` / `onPointer*` de `PlayCanvas`) : au drag,
  la carte suit le doigt sans résistance (`deckDragging`) ; à la relâche elle part si elle a été tirée au-delà
  de `deckReleaseCommit` ou lancée (`deckFlickVelocity`), sinon elle revient ; un long drag enchaîne plusieurs
  cartes. Au trackpad, un geste = une carte : la queue d'inertie est ignorée, mais un nouveau geste passe tout
  de suite (pas de verrou). Molette à crans : un cran = une carte (`stepCooldown` entre deux). La carte qui
  part repart de la hauteur où on l'a lâchée (`deckPullCommit`). Réglages : Animation › « Carte suivante ».
- Fin du tortillement de la carte (après la vague d'ouverture) : elle revient à plat par un retour doux et
  non d'un coup (`twistSettleStart`, `twistSettle`, `twistSettleEasing`, onglet Animation › « 4 Vague » ;
  `transition-presets.ts`).
- Arrivée de la carte (juste avant qu'elle se pose) : dès que le pack est chargé, la caméra recule d'un cran
  puis revient vers le cadrage de la vue détail (`arrivalDip`, 0.22 : la part du zoom perdue au creux ;
  0 = l'ancienne trajectoire, à l'identique). Le creux tombe exactement quand la piste `dezoom` démarre et le
  zoom finit sur `detailZoom`, comme avant. Pack déjà chargé avant le hold : le recul part du hold. Pack
  chargé pendant le hold : il part à ce moment, et comme la vague de chargement finit son cycle avant de
  traverser, `advanceClock` (`PlayCanvas.tsx`) compte le temps écoulé (`arrivalWait`) et celui qu'il reste
  (`arrivalSpan`) pour qu'`arrivalBounds` (`transition-presets.ts`) étire la fenêtre d'autant : pas de palier
  au creux. `arrivalStart` retarde le départ (borné à 60 % de la fenêtre, au-delà le recul se réduirait à un
  à-coup), `arrivalEasing` règle la courbe (`easeInOutCubic`, doux aux deux bouts). Ignoré pendant un retour
  (rewind). Avec les préréglages dont `approachZoom` dépasse `detailZoom`, il n'y a pas de remontée : le
  recul ne fait qu'avancer et raidir la descente (le zoom ne remonte que si le creux passe sous
  `detailZoom`, comme avec la config par défaut). Réglages : Animation › « 5 Cascade et cadrage » ›
  « Arrivee (recul puis zoom) » ; le calcul est dans `samplePlaying` (`transition-timeline.ts`).
- Punch d'arrivée (la carte se pose et les layers descendent de derrière elle) : toute la pile gonfle d'un
  facteur `1 + frame.punch` autour du centre de la carte du dessus, puis retombe, pendant la fenêtre `lock` qui
  suit la vague (`lockScalePunch`, 0.14 = +14 % au pic, 0.18 et 0.2 avec les préréglages snappy et dramatic,
  0 = aucun punch ; `lockPunchAttack`, 0.22 : la part de la piste `lock` passée à monter, petit = coup sec). Ce
  facteur est à part de `tileScale` (le gonflement de la tuile pendant le chargement) et s'applique à toutes les
  cartes à l'affichage (`SecondaryGalleryPlanes.tsx`) : `deckTop` l'inclut. Les layers naissent centrés derrière
  la carte et descendent à leur place pendant l'ouverture (`stackDrop`, 1 ; 0 = depuis le bord bas de la carte,
  l'ancien trajet). Mesuré en 1440 × 900 : la carte passe de 660 à 767 puis 684 px à l'écran. Dans une mise en
  page où elle rétrécit pendant l'ouverture (mobile : la tuile prend presque toute la largeur), le punch ne fait
  que ralentir ce rétrécissement. Réglages : Animation › « 5 Cascade et cadrage » (`lockScalePunch`,
  `lockPunchAttack`) et dossier « Layers » (`stackDrop`) ; l'inspecteur a un canal « punch ».
- Pastille du nombre de médias (au survol d'une carte, en haut à droite) : `mediaCount`, le nombre de médias
  utilisables de la galerie (images avec fichier, vidéos avec fichier ou url : le même compte que les cartes de
  la pile), arrive avec la liste chargée par `/play` (`playArtifactsQuery`, `PlayArtifact`) ; `PlayCanvas` le passe
  en `counts`, indexé comme `LayoutPoint.artifactIndex`. `HoverCountPill` est un nœud DOM de la surface, sans
  état React, que `HoverCountDriver` (dans le Canvas, monté après la mosaïque) déplace à chaque frame : il projette
  le coin haut droit de la carte survolée avec la caméra de cette frame (grossissement de survol, rotation de
  repos, retrait `countInset`, 8 px de marge au bord de l'écran) et écrit position, opacité et texte dans le DOM.
  Elle ne glisse jamais d'une carte à l'autre : en changeant de carte elle s'efface sur place, puis la suivante
  apparaît ; quand le pointeur quitte la carte, elle reste accrochée à son coin le temps de s'effacer. Pas pendant
  l'ouverture d'une carte ; « Rejouer le survol » (debug) l'affiche sur la carte sélectionnée. Un projet à un seul
  média affiche « 1 » : `countMin` la réserve aux projets de N médias ou plus. Elle ignore le fisheye et
  l'inclinaison de la tuile, et n'est pas filtrée sur tactile (un toucher la fait apparaître un instant, comme la
  vague de survol). Réglages : Animation › « Survol » › « Pastille medias » (`hover.countOpacity`, 0 = masquée ;
  `countMin`, `countInset`, `countScale`, `countSpeed`).
- Pile de cartes en boucle : la carte du dessus et `stackDepth` layers dessous (2 par défaut, donc trois cartes
  visibles ; 6 au plus, `STACK_DEPTH_MAX`), même quand le projet n'a qu'un ou deux médias : la même carte revient
  alors derrière elle-même. Le deck parcourt un anneau de cases (`components/play/deck-ring.ts`, sans three ni
  React, donc testable hors navigateur) : la case s montre toujours le média `s mod K` et l'anneau compte un
  multiple de K cases, au moins `2 × STACK_DEPTH_MAX + 4` (16 pour 1 ou 2 médias, 18 pour 3, 20 pour 5). La
  case qui passe de la tête de la pile à son fond le fait hors de vue (profondeur ≥ `stackDepth` + 1, donc
  opacité 0), et revient en fondu sur un pas à mesure que la pile avance. Un média peut donc occuper plusieurs
  cases : une seule est « principale » (celle de la tuile à l'ouverture, celle du dessus au retour, `keptSlot`),
  les autres s'effacent avec le reste de la pile, et le poids d'un média pour le dégradé du panneau est le plus
  fort de ses cases. Les images ne se chargent qu'une fois par url (`pendingImageLoads`), les vidéos partagent
  déjà leur texture. Le dernier layer garde son opacité entière (`layerOpacityAt`), au-delà la carte s'efface
  sur un pas.
- Rotation 3D de la pile (vue détail, `SecondaryGalleryPlanes.tsx`) : toute la pile est un groupe three qui
  pivote autour du centre de la carte du dessus selon la position de la souris, le côté du curseur reculant
  (`deckTilt`, 7° au plus ; négatif = l'inverse, 0 = à plat). Deux groupes imbriqués (l'extérieur pivote, l'intérieur
  ramène l'origine au monde) : les cartes gardent leurs coordonnées monde, donc `deckTop`, `deckFx` et la
  traction restent exprimés hors rotation (les éclats et l'origine des pixels de fond ne suivent pas la
  rotation, d'environ 2 px à 7°). Chaque layer recule en z (`stackDepthZ`, 80 px écran, borné à 140 unités
  monde) : c'est cet écart qui fait la parallaxe, un layer de plus se décale d'environ `stackDepthZ × sin(rotation)`.
  L'empilement visible reste celui de `renderOrder` (pas de test de profondeur). La caméra est orthographique :
  chaque carte reçoit en plus la même inclinaison dans son shader (`uCardTilt`, `applyCardTilt` de
  `rounded-frame.ts`) pour avoir une perspective, réglée par `stackPerspective` (0 = rotation sans trapèze,
  1 = naturelle). Le groupe et le warp tournent dans le même ordre (X puis Y, Euler « YXZ ») et le même sens.
  `deckTiltLayerGain` ajoute une inclinaison propre aux layers profonds (0 : ils suivent le groupe, rigides).
  La rotation suit le pointeur dès qu'il a bougé sur /play (`runtime.pointer.seen`), se lisse
  (`deckTiltSmooth`) et revient à plat pendant le retour ; la pile masquée repart de zéro. Réglages :
  Animation › « Carte suivante » › « Rotation 3D de la pile (souris) ».
- Dézoom de la caméra en mouvement : lié au retard de la caméra sur sa cible
  (`components/play/camera-dezoom.ts`), pas à une vitesse lissée à part : un lissage de plus sur le zoom
  réintroduirait une animation de fin sur un canvas déjà statique. Au drag et à la molette, le zoom pivote
  autour du pointeur (`dezoomAnchor`) ; réglages dans `/play#debug` › Global › Dezoom en mouvement.
- La scène 3D vit dans le layout (`components/play/PlayHost.tsx`) : montée à la première visite de
  `/play`, puis gardée en vie (invisible, `frameloop="never"`) ; la page `/play` ne fait que lui passer
  les artifacts via `<PlayMount>`. Elle ne passe donc pas par les `<ViewTransition>` des autres pages et
  joue sa propre entrée / sortie (`components/play/page-presence.ts`, `PagePresenceDriver`) : une grandeur
  `runtime.page.presence` (0..1) avance vers 1 quand /play est la page et la scène prête, vers 0 sinon.
  Entrée (premier chargement après le loader, ou retour) : les cartes de la mosaïque poppent du centre de
  l'écran vers les bords avec un léger rebond, et la mosaïque se déploie autour du centre (zoom). Sortie :
  l'inverse (les bords partent d'abord), puis la surface s'efface par-dessus la page qui arrive, déjà
  cliquable. `shown` (PlayCanvas) garde le rendu actif le temps de la sortie ; la scène n'est remise au
  repos qu'une fois la surface masquée, et revenir en pleine sortie repart de l'état courant. Réglages :
  Global › « Transition de page » (`page.*`) ; `prefers-reduced-motion` coupe l'animation. Curseur système partout, /play
  compris (retrait demandé par oré le 2026-12-30), en flèche (liens internes et boutons compris) ; seuls les liens
  externes (`http`, `mailto:`, `tel:`, `target="_blank"`) gardent la main.
- Empilement des cartes : au seul `renderOrder`, jamais à la profondeur. Les matériaux des cartes (mosaïque,
  deck) n'ont ni `depthTest` ni `depthWrite`, et `applyCardTilt` reste un warp 2D (z = 0) : un z réel
  ferait se découper deux cartes inclinées voisines. Ordre : contour de chaque carte = le rang de sa carte
  − 0.5 (donc juste sous elle) · mosaïque 0 · tuile qui s'ouvre 10 · vague de sélection 20 · pixels de fond
  50 (`AMBIENT_RENDER_ORDER`) · deck `100 − d·10` (≈ 65 à 110 avec `stackDepth` à 2 ; au-delà de 4 layers, les
  plus profonds passent sous les pixels de fond, à une opacité déjà quasi nulle) · carte qui revient 200 ·
  éclats 300. Toute nouvelle couche prend une valeur dans cet ordre. Un champ d'éclats, lui, se pose en
  `groupOrder` sur son groupe, pas en `renderOrder` sur ses meshes : three trie d'abord par le rang du
  groupe le plus proche, et ce rang l'emporte sur celui des enfants.
- Canvas : fond de points CSS (`updateBackgroundDots`), cartes presque à plat (`plane.rotationRange` à 1.5°,
  `hover.rotate` à 0) et contour (`components/play/CardShadow.tsx`) pour les détacher des points. C'est
  l'ancienne ombre portée, devenue un liseré net, comme le plastique qui entoure une carte ; il suit toutes
  les cartes, mosaïque et deck, avant comme après l'ouverture. C'est un quad SDF enfant du mesh de la
  carte : il hérite de sa position, relit sa taille à chaque frame et suit l'opacité de sa carte (celle des
  cartes du fond du deck, réduites par `stackOpacity`, comprise). Son `raycast` est neutralisé : R3F teste
  aussi les enfants d'un mesh à écouteurs, et un contour plus grand que la carte élargirait le survol. Les
  réglages (`shadow.*`) sont dans l'onglet Media › « Contour (ombre) », plus dans canvas.
- Réglages visuels : `/play#debug`, 5 onglets (global : caméra + curseur ; media : dimensions, forme +
  contour (ombre) ; canvas : layout + fond de points ; style : select « prism » ; animation : survol /
  ouverture / carte suivante, avec inspecteur et rejeu). Le code vit dans `components/play/debug/`.
  `window.__play` expose l'état. Le panneau fait 620 px de large (`PlayDebug.tsx`) et les libellés passent à
  la ligne au lieu d'être coupés par « … » (`#leva__root label`, `globals.css` : plusieurs dépassent
  500 px) : un nouveau réglage peut garder un libellé explicite, sans l'abréger.
- Composition de /play : posée à la main dans `/play/edit` (`components/play/editor/`), un grand carré où
  chaque artifact a position, échelle et rotation (degrés, sens horaire ; y vers le haut), répété en tuiles
  sur /play. Stockée dans le singleton Sanity `playComposition`, avec les réglages du fond de points ;
  `play-composition.ts` la convertit en tuile (`buildCompositionTile`). Sans élément posé, /play retombe sur
  le placement automatique (`gravity-layout.ts`) ; `/play#debug` › Canvas › Layout permet de comparer les deux.
  La sauvegarde passe par `POST /api/play-composition`, qui demande `SANITY_API_WRITE_TOKEN` (token Sanity
  Editor) et `PLAY_EDITOR_PASSWORD` dans l'environnement ; sans eux, l'éditeur garde un brouillon local et
  propose l'export JSON. L'échelle 1 = le gabarit du placement auto (`BASE_MAX_WIDTH` × `BASE_MAX_HEIGHT`).
- En production (`VERCEL_ENV === "production"`, donc aurelienlouvel.space seulement), `/play` affiche
  « build in progress » à la place de la scène (`app/play/page.tsx`) ; le staging, les previews et le dev
  gardent /play entier. Retirer ce garde quand /play est prêt à sortir. Sous le texte, `BuildProgress` : un
  champ aéré de 18 × 5 cases, pixels arrondis à 30 %, dans une silhouette irrégulière tirée à chaque passage
  (pas un rectangle) (DA de la pastille play : 40 à 60 % des cases portent un pixel gris très peu
  opaque, les autres restent blanches) mi-progress mi-loader, qui se remplit de gauche à droite (front vif,
  traîne qui retombe et scintille) avec un front tiré au hasard (motif « scatter », « columns », « diagonal » ou « rows », largeur et
  rythme aléatoires), une vague sur les pixels allumés, puis se vide et repart sur un nouveau tirage.
