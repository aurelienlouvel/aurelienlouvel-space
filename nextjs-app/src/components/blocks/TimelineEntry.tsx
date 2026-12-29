"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { PortableText } from "@portabletext/react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
  type Variants,
} from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import posthog from "posthog-js";
import { portableComponents } from "@/components/blocks/TextBlock";
import { LogoTile } from "@/components/blocks/LogoTile";
import { brandTint, colorFromImageUrl } from "@/lib/dominant-color";
import { holdInPlace, refreshScrollLimit } from "@/lib/scroll";
import { useMessages } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

/** Une section de la timeline : son nom (PostHog) et l'entrée ouverte (une seule à la fois). */
const SectionContext = createContext<{
  section: string;
  openId: string | null;
  setOpenId: Dispatch<SetStateAction<string | null>>;
}>({ section: "info", openId: null, setOpenId: () => {} });

/** Une section de la timeline (Experience, Education…) : une seule entrée ouverte à la fois. */
export function TimelineSection({
  section,
  className,
  children,
}: {
  section: string;
  className?: string;
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <SectionContext.Provider value={{ section, openId, setOpenId }}>
      <div className={className}>{children}</div>
    </SectionContext.Provider>
  );
}

export type TimelineCardOrg = {
  name: string;
  logoUrl: string | null;
  websiteUrl?: string | null;
};

export type TimelineCardRole = {
  id: string;
  /** Absent quand l'en-tête porte déjà le titre (entrée sans organisation). */
  title?: string | null;
  contractType?: string | null;
  startDate: string | null;
  endDate: string | null;
  description?: unknown[] | null;
};

/** Un Portable Text vide (`null`, `[]`) n'a rien à montrer. */
function hasDescription(description: unknown[] | null | undefined) {
  return Array.isArray(description) && description.length > 0;
}

/** Le logo d'une entrée, arrondi à 16 px. */
export function TimelineLogo({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}) {
  return (
    <LogoTile
      name={name}
      logoUrl={logoUrl}
      className="h-10 w-10 rounded-[16px] text-base"
    />
  );
}

/**
 * Deux courbes sans rebond : l'ouverture part vite et se pose longuement
 * (ease-out marqué), la fermeture est plus courte et symétrique, pour que
 * l'entrée se range sans traîner.
 */
const EASE_OPEN = [0.22, 1, 0.36, 1] as const;
const EASE_CLOSE = [0.4, 0, 0.2, 1] as const;
const OPEN: Transition = { duration: 0.42, ease: EASE_OPEN };
const CLOSE: Transition = { duration: 0.3, ease: EASE_CLOSE };
const INSTANT: Transition = { duration: 0 };
/** Le temps que les panneaux s'ouvrent et se replient, avec un peu de marge. */
const HOLD_MS = 550;

/** `https://www.konexio.eu/` → `konexio.eu` */
function displayUrl(url: string) {
  return url
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

/**
 * L'adresse d'un site (sans `https://`), avec une flèche, ouverte dans un nouvel
 * onglet. Le clic ne remonte pas jusqu'à la ligne (pas de dépliage).
 */
export function WebsiteLink({
  url,
  focusable = true,
}: {
  url: string;
  focusable?: boolean;
}) {
  const t = useMessages().info;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={focusable ? undefined : -1}
      onClick={(event) => {
        event.stopPropagation();
        posthog.capture("organization_website_clicked");
      }}
      className="group/link relative inline-flex items-center gap-0.5 self-start rounded-md text-sm font-medium text-stone-500 underline decoration-transparent underline-offset-4 transition-colors duration-150 outline-none hover:text-stone-900 hover:decoration-stone-300 focus-visible:ring-2 focus-visible:ring-stone-300"
    >
      {displayUrl(url)}
      <HugeiconsIcon
        icon={ArrowUpRight01Icon}
        size={14}
        strokeWidth={2}
        aria-hidden="true"
        className="text-stone-400 transition-[color,translate] duration-150 group-hover/link:-translate-y-px group-hover/link:translate-x-px group-hover/link:text-stone-800"
      />
      <span className="sr-only">{t.newTab}</span>
    </a>
  );
}

/**
 * À l'ouverture, la hauteur s'ouvre et la description arrive presque aussitôt ;
 * à la fermeture, elle s'efface vite pendant que la hauteur se replie. Avec
 * `instant` (`prefers-reduced-motion`), les mêmes états sans transition.
 */
function buildVariants(instant: boolean) {
  const opening = instant ? INSTANT : OPEN;
  const closing = instant ? INSTANT : CLOSE;
  const fadeOut: Transition = instant
    ? INSTANT
    : { duration: 0.14, ease: "easeOut" };
  const fadeIn: Transition = instant
    ? INSTANT
    : { duration: 0.32, ease: EASE_OPEN };

  const panel: Variants = {
    closed: { height: 0, transition: closing },
    open: { height: "auto", transition: opening },
  };
  const content: Variants = {
    closed: {
      transition: instant
        ? { staggerChildren: 0 }
        : { staggerChildren: 0.02, staggerDirection: -1 },
    },
    open: {
      transition: instant
        ? { staggerChildren: 0 }
        : { staggerChildren: 0.05, delayChildren: 0.06 },
    },
  };
  // Le contenu monte de quelques pixels en arrivant, et s'efface sur place.
  const item: Variants = {
    closed: { opacity: 0, y: 2, transition: fadeOut },
    open: { opacity: 1, y: 0, transition: fadeIn },
  };
  return { panel, content, item };
}
const VARIANTS = buildVariants(false);
const VARIANTS_INSTANT = buildVariants(true);

/** La teinte de fond d'une entrée ouverte, tirée du logo (`null` : gris neutre). */
function useBrandTint(logoUrl: string | null) {
  const [tint, setTint] = useState<string | null>(null);
  useEffect(() => {
    if (!logoUrl) return;
    let cancelled = false;
    colorFromImageUrl(logoUrl).then((color) => {
      if (!cancelled) setTint(color ? brandTint(color) : null);
    });
    return () => {
      cancelled = true;
    };
  }, [logoUrl]);
  return tint;
}

/** Un bloc qui se déplie en hauteur sous la ligne (ou sous le poste) qu'il complète. */
function EntryPanel({
  open,
  id,
  label,
  onClosed,
  className,
  children,
}: {
  open: boolean;
  id: string;
  label: string;
  onClosed: () => void;
  className?: string;
  children: ReactNode;
}) {
  const v = useReducedMotion() ? VARIANTS_INSTANT : VARIANTS;
  return (
    <AnimatePresence initial={false} onExitComplete={onClosed}>
      {open && (
        <motion.div
          key="panel"
          id={id}
          role="region"
          aria-label={label}
          variants={v.panel}
          initial="closed"
          animate="open"
          exit="closed"
          onAnimationComplete={refreshScrollLimit}
          className="relative overflow-hidden"
        >
          <motion.div variants={v.content} className={className}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Un élément d'un `EntryPanel` : il apparaît en fondu, l'un après l'autre. */
function PanelItem({ children }: { children: ReactNode }) {
  const v = useReducedMotion() ? VARIANTS_INSTANT : VARIANTS;
  return <motion.div variants={v.item}>{children}</motion.div>;
}

function RoleDescription({ value }: { value: unknown[] }) {
  return (
    <div className="text-base leading-relaxed text-stone-600 [&_p+p]:mt-3 [&_strong]:font-semibold [&_strong]:text-stone-800">
      <PortableText
        value={value as Parameters<typeof PortableText>[0]["value"]}
        components={portableComponents}
      />
    </div>
  );
}

/**
 * Une entrée de la timeline (une ligne, ou un groupe de postes dans la même
 * organisation). La ligne ne bouge pas à l'ouverture : seule la description se
 * déplie dessous, et le fond prend une teinte très claire de la couleur
 * dominante du logo (gris neutre pour un logo noir, blanc ou sans couleur).
 * Le site de l'organisation, s'il y en a un, suit la description. Dans un groupe
 * (`renderRole`), chaque description se déplie sous son propre poste, et le fil
 * sous le logo s'allonge avec elles.
 *
 * Un bouton disclosure (`aria-expanded`, `aria-controls`) couvre l'en-tête ;
 * Échap ou un clic hors de l'entrée la referme. Une seule entrée ouverte par
 * section ; sans description ni site, l'entrée ne s'ouvre pas.
 */
export function TimelineEntry({
  id,
  trackTitle,
  org,
  roles,
  primary,
  aside,
  summary,
  renderRole,
  logoAside,
  className,
}: {
  id: string;
  /** Le titre envoyé à PostHog (`info_entry_expanded`). */
  trackTitle: string;
  org: TimelineCardOrg;
  roles: TimelineCardRole[];
  /** La ligne en gras (par défaut, le nom de l'organisation). */
  primary?: string;
  /** À droite de la ligne en gras (les dates). */
  aside?: ReactNode;
  /** Sous la ligne en gras (poste, dates en mobile, lien). */
  summary?: ReactNode;
  /** La ligne d'un poste dans un groupe ; sa description se déplie dessous. */
  renderRole?: (role: TimelineCardRole) => ReactNode;
  /** Sous le logo (le fil d'un groupe). */
  logoAside?: ReactNode;
  /** Classes du cadre (marges, espacement). */
  className?: string;
}) {
  const { section, openId, setOpenId } = useContext(SectionContext);
  const open = openId === id;
  const panelId = useId();
  const tint = useBrandTint(org.logoUrl);
  // Le fond reste tant que le panneau n'a pas fini de se replier, quel
  // que soit le chemin de fermeture (ligne, Échap, clic dehors, autre entrée).
  const [expanded, setExpanded] = useState(open);
  if (open && !expanded) setExpanded(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const described = roles.filter((role) => hasDescription(role.description));
  // Dans un groupe, les descriptions sont sous leur poste, pas dans le panneau du bas.
  const below = renderRole ? [] : described;
  const hasBottomPanel = below.length > 0 || Boolean(org.websiteUrl);
  const rolePanelId = (role: TimelineCardRole) => `${panelId}-${role.id}`;
  const controls = [
    ...(renderRole ? described.map(rolePanelId) : []),
    ...(hasBottomPanel ? [panelId] : []),
  ].join(" ");
  const expandable = described.length > 0 || Boolean(org.websiteUrl);

  // Échap et clic hors de l'entrée la referment. On attend le relâchement :
  // fermer dès l'appui ferait remonter la page sous le pointeur, et le clic
  // n'atteindrait plus l'entrée visée.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpenId(null);
      buttonRef.current?.focus();
    }
    const isOutside = (event: PointerEvent) =>
      !rootRef.current?.contains(event.target as Node);
    // Un appui commencé dans l'entrée (sélection de texte) ne la referme pas.
    let pressedOutside = false;
    function onPointerDown(event: PointerEvent) {
      pressedOutside = isOutside(event);
    }
    function onPointerUp(event: PointerEvent) {
      if (!pressedOutside || !isOutside(event)) return;
      // Ne referme que celle-ci, pas une autre ouverte entre-temps.
      setOpenId((current) => (current === id ? null : current));
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
    };
  }, [open, id, setOpenId]);

  function onClosed() {
    setExpanded(false);
    refreshScrollLimit();
  }

  // Toute l'entrée est cliquable (ligne, description, marges) ; un clic sur un
  // lien s'arrête au lien, et une sélection de texte n'ouvre ni ne ferme rien.
  function toggle() {
    if (!expandable) return;
    if (window.getSelection()?.toString()) return;
    if (open) {
      setOpenId(null);
    } else {
      // Une entrée ouverte plus haut se replie en même temps : la ligne cliquée
      // reste sous le pointeur au lieu de remonter avec la page.
      if (rootRef.current) holdInPlace(rootRef.current, HOLD_MS);
      setOpenId(id);
      posthog.capture("info_entry_expanded", { section, title: trackTitle });
    }
  }

  return (
    <div
      ref={rootRef}
      data-open={expanded ? "" : undefined}
      onClick={toggle}
      style={open && tint ? { backgroundColor: tint } : undefined}
      className={cn(
        expandable && "cursor-pointer",
        "group/entry relative rounded-2xl transition-[background-color,scale] duration-300",
        "hover:bg-stone-50 data-[open]:bg-stone-50",
        "not-data-[open]:hover:scale-[0.985] motion-reduce:transition-none motion-reduce:hover:scale-100",
        className,
      )}
    >
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          disabled={!expandable}
          aria-expanded={open}
          aria-controls={controls || undefined}
          aria-label={trackTitle}
          className="absolute -inset-4 cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-stone-300 disabled:cursor-default"
        />
        {/* Le clic remonte jusqu'au cadre ; le bouton porte l'état pour le clavier et les lecteurs d'écran. */}
        <div className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4">
          <span className="row-span-2 flex flex-col items-center">
            <TimelineLogo name={org.name} logoUrl={org.logoUrl} />
            {logoAside && (
              <span className="flex w-full flex-1 flex-col items-center">
                {logoAside}
              </span>
            )}
          </span>
          <span className="col-start-2 row-start-1 flex min-w-0 items-center self-start">
            <span className="min-w-0 text-lg font-bold text-stone-900">
              {primary ?? org.name}
            </span>
          </span>
          {aside && <span className="col-start-3 row-start-1">{aside}</span>}
          {summary && (
            <div className="col-span-2 col-start-2 row-start-2 flex flex-col">
              {summary}
            </div>
          )}
          {renderRole && (
            <div className="col-span-2 col-start-2 row-start-2 mt-1 flex flex-col gap-2">
              {roles.map((role) => (
                <div key={role.id} className="flex flex-col">
                  {renderRole(role)}
                  {hasDescription(role.description) && (
                    <EntryPanel
                      open={open}
                      id={rolePanelId(role)}
                      label={role.title ?? org.name}
                      onClosed={onClosed}
                      className="pt-1 pb-3"
                    >
                      <PanelItem>
                        <RoleDescription value={role.description ?? []} />
                      </PanelItem>
                    </EntryPanel>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Aligné sur le texte de la ligne (logo 40px + gouttière 16px). */}
      {hasBottomPanel && (
        <EntryPanel
          open={open}
          id={panelId}
          label={org.name}
          onClosed={onClosed}
          className="flex flex-col gap-4 pt-3 pb-1 pl-14"
        >
          {below.map((role) => (
            <PanelItem key={role.id}>
              <RoleDescription value={role.description ?? []} />
            </PanelItem>
          ))}
          {org.websiteUrl && (
            <PanelItem>
              <WebsiteLink url={org.websiteUrl} />
            </PanelItem>
          )}
        </EntryPanel>
      )}
    </div>
  );
}
