import type { ReactNode } from "react";
import {
  Analytics01Icon,
  BubbleChatIcon,
  Compass01Icon,
  FavouriteIcon,
  Idea01Icon,
  Search01Icon,
  ShuffleIcon,
  UserGroupIcon,
  ArrowUpRight01Icon,
  ChartBarLineIcon,
  ComponentIcon,
  CubeIcon,
  Cursor01Icon,
  Diamond02Icon,
  Globe02Icon,
  Layers01Icon,
  Location01Icon,
  Mail01Icon,
  SmartPhone01Icon,
  SourceCodeIcon,
  TestTube01Icon,
  Telescope01Icon,
  Flag02Icon,
  TranslateIcon,
  UserSearch01Icon,
  WebDesign01Icon,
} from "@hugeicons/core-free-icons";
import {
  Circle,
  Document,
  Image,
  Link,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { getMessages } from "@/i18n/messages";
import { SOCIAL_LOGOS } from "@/lib/social-logos";
import type { ResumeData, ResumeEntry } from "./data";
import type { LogoImages } from "./images";
import { richLines } from "./rich-text";

// Les gris `zinc` du site.
const ZINC = {
  100: "#f4f4f5",
  200: "#e4e4e7",
  500: "#71717b",
  600: "#52525c",
  900: "#18181b",
};

// La grille : le parcours à gauche, une colonne étroite à droite. Un texte n'est
// jamais plus large que `MEASURE`.
const ASIDE_WIDTH = 136;
const MEASURE = 326;
const LOGO = 20;

/** Le picto de chaque skill, dans l'ordre de `SKILLS` (`data.ts`), le même dans les deux langues. */
const SKILL_ICONS = [
  Telescope01Icon,
  UserSearch01Icon,
  TestTube01Icon,
  Analytics01Icon,
  ChartBarLineIcon,
  Diamond02Icon,
  WebDesign01Icon,
  Cursor01Icon,
  SmartPhone01Icon,
  Layers01Icon,
  ComponentIcon,
  Flag02Icon,
  SourceCodeIcon,
  CubeIcon,
];

/** Le picto de chaque soft skill, dans l'ordre de `SOFT_SKILLS` (`data.ts`). */
const SOFT_SKILL_ICONS = [
  Idea01Icon,
  Search01Icon,
  FavouriteIcon,
  UserGroupIcon,
  Compass01Icon,
  BubbleChatIcon,
  ShuffleIcon,
];

const s = StyleSheet.create({
  page: {
    paddingVertical: 32,
    paddingHorizontal: 40,
    fontFamily: "Neue Montreal",
    fontSize: 7.2,
    lineHeight: 1.36,
    color: ZINC[600],
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  identity: { flexDirection: "row", alignItems: "center", columnGap: 12 },
  portrait: { width: 48, height: 48, borderRadius: 14 },
  name: {
    fontSize: 15,
    lineHeight: 1.2,
    fontWeight: 500,
    letterSpacing: -0.3,
    color: ZINC[900],
  },
  nameRow: { flexDirection: "row", alignItems: "flex-end" },
  stars: { marginBottom: 3.2 },
  jobTitle: {
    marginTop: 1,
    fontSize: 13.5,
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacing: -0.2,
    color: ZINC[500],
  },
  contacts: { alignItems: "flex-end", rowGap: 6 },
  contactRow: { flexDirection: "row", columnGap: 6 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 4,
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: ZINC[100],
    color: ZINC[900],
    fontSize: 8,
    lineHeight: 1,
    textDecoration: "none",
  },
  social: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: ZINC[100],
  },
  bio: { marginTop: 14, fontSize: 8.2 },
  columns: { flexGrow: 1, flexDirection: "row", columnGap: 22, marginTop: 16 },
  // Une page pleine : les sections se partagent l'espace libre.
  main: { flex: 1, justifyContent: "space-between", rowGap: 11 },
  aside: {
    width: ASIDE_WIDTH,
    rowGap: 18,
    fontSize: 7,
  },
  title: {
    marginBottom: 7,
    fontFamily: "Neue Montreal",
    fontSize: 7.5,
    fontWeight: 500,
    color: ZINC[500],
  },
  entries: { rowGap: 9 },
  list: { rowGap: 0.8 },
  // La police pose ses lettres bas dans la ligne : à côté d'un picto, on les remonte.
  raised: { position: "relative", top: -0.8 },
  raisedSmall: { position: "relative", top: -0.6 },
  skill: { flexDirection: "row", alignItems: "center", columnGap: 5 },
  // Dans sa ligne (interligne 1,36), le texte est plus haut que le centre : le picto remonte avec lui.
  skillIcon: { position: "relative", top: -0.8 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 3,
    height: 14,
    paddingLeft: 3,
    paddingRight: 5,
    borderRadius: 7,
    backgroundColor: ZINC[100],
    color: ZINC[900],
    fontSize: 6.3,
    lineHeight: 1,
  },
  badgeLogo: { width: 9, height: 9, borderRadius: 2.5, objectFit: "contain" },
  entry: { flexDirection: "row", columnGap: 10 },
  logo: { width: LOGO, height: LOGO, borderRadius: 6.5, objectFit: "contain" },
  initial: {
    width: LOGO,
    height: LOGO,
    borderRadius: 6.5,
    paddingTop: 4,
    textAlign: "center",
    fontWeight: 700,
    color: ZINC[500],
    backgroundColor: ZINC[200],
  },
  body: { flex: 1 },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: 12,
  },
  entryName: { fontSize: 8.5, fontWeight: 700, color: ZINC[900] },
  muted: { color: ZINC[500] },
  link: {
    fontWeight: 400,
    fontSize: 7.5,
    color: ZINC[500],
    textDecoration: "none",
  },
  dates: { flexShrink: 0, fontWeight: 500, color: ZINC[500] },
  bullet: { flexDirection: "row", columnGap: 5, maxWidth: MEASURE },
  paragraph: { marginTop: 3, maxWidth: MEASURE },
  strong: { fontWeight: 700 },
  inlineLink: { color: ZINC[600], textDecoration: "underline" },
});

/**
 * Les étoiles du pseudo, « ˖ ࣪⊹ » : la police du CV ne les a pas, elles sont donc dessinées,
 * à la hauteur du nom (repère de 2048 unités par cadratin, ligne de base à y = 1500).
 */
function Stars() {
  const size = 15 / 2048;
  return (
    <Svg
      viewBox="0 0 3165 1700"
      width={3165 * size}
      height={1700 * size}
      style={s.stars}
    >
      <Rect x={324} y={647} width={150} height={598} fill={ZINC[500]} />
      <Rect x={100} y={871} width={598} height={150} fill={ZINC[500]} />
      <Circle cx={1120} cy={250} r={95} fill={ZINC[500]} />
      <Rect x={2223} y={120} width={168} height={525} fill={ZINC[500]} />
      <Rect x={2223} y={1071} width={168} height={525} fill={ZINC[500]} />
      <Rect x={2519} y={773} width={525} height={170} fill={ZINC[500]} />
      <Rect x={1570} y={773} width={525} height={170} fill={ZINC[500]} />
    </Svg>
  );
}

type IconData = typeof Globe02Icon;

/** Une icône HugeIcons, redessinée avec les formes du PDF. */
function Icon({ icon, size = 9 }: { icon: IconData; size?: number }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      {icon.map(([tag, attrs], i) => {
        const stroke = {
          stroke: ZINC[500],
          strokeWidth: 1.8,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          fill: "none",
        } as const;
        return tag === "circle" ? (
          <Circle
            key={i}
            cx={Number(attrs.cx)}
            cy={Number(attrs.cy)}
            r={Number(attrs.r)}
            {...stroke}
          />
        ) : (
          <Path key={i} d={String(attrs.d)} {...stroke} />
        );
      })}
    </Svg>
  );
}

function Pill({
  icon,
  href,
  children,
}: {
  icon: IconData;
  href?: string;
  children: ReactNode;
}) {
  const content = (
    <>
      <Icon icon={icon} />
      {children}
    </>
  );
  return href ? (
    <Link src={href} style={s.pill}>
      {content}
    </Link>
  ) : (
    <View style={s.pill}>{content}</View>
  );
}

/** Portable Text : paragraphes, puces, gras et liens. */
function RichText({ value }: { value: unknown[] | null }) {
  return richLines(value).map((line, i) => {
    const content = line.spans.map((span, j) => {
      const style = span.bold ? s.strong : {};
      return span.href ? (
        <Link key={j} src={span.href} style={[s.inlineLink, style]}>
          {span.text}
        </Link>
      ) : (
        <Text key={j} style={style}>
          {span.text}
        </Text>
      );
    });
    // Une puce garde son retrait quand elle passe à la ligne.
    return line.bullet ? (
      <View key={i} style={[s.bullet, { marginTop: line.first ? 3 : 0.5 }]}>
        <Text>•</Text>
        <Text style={{ flex: 1 }}>{content}</Text>
      </View>
    ) : (
      <Text key={i} style={s.paragraph}>
        {content}
      </Text>
    );
  });
}

function Entry({ entry, logos }: { entry: ResumeEntry; logos: LogoImages }) {
  const logo = entry.logoUrl ? logos.get(entry.logoUrl) : null;
  return (
    <View style={s.entry} wrap={false}>
      {logo ? (
        // eslint-disable-next-line jsx-a11y/alt-text -- image de PDF, pas une balise <img>
        <Image src={logo} style={s.logo} />
      ) : (
        <Text style={s.initial}>{entry.name.charAt(0)}</Text>
      )}
      <View style={s.body}>
        <View style={s.line}>
          <Text style={s.entryName}>
            {entry.name}
            {entry.link && (
              <>
                {"  "}
                <Link src={entry.link.url} style={s.link}>
                  {entry.link.label}
                </Link>
              </>
            )}
          </Text>
          {entry.dates && <Text style={s.dates}>{entry.dates}</Text>}
        </View>
        {entry.roles.map((role, i) => (
          <View key={role.id} style={i > 0 ? { marginTop: 6 } : {}}>
            <View style={s.line}>
              <Text>
                {role.title}
                {role.detail && <Text style={s.muted}> · {role.detail}</Text>}
              </Text>
              {role.dates && <Text style={s.dates}>{role.dates}</Text>}
            </View>
            <RichText value={role.description} />
          </View>
        ))}
        <RichText value={entry.description} />
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Text style={s.title}>{title}</Text>
      {children}
    </View>
  );
}

/** Une liste de skills, un picto devant chaque ligne. */
function Skills({ items, icons }: { items: string[]; icons: IconData[] }) {
  return (
    <View style={s.list}>
      {items.map((item, i) => (
        <View key={item} style={s.skill}>
          {icons[i] && (
            <View style={s.skillIcon}>
              <Icon icon={icons[i]} size={8} />
            </View>
          )}
          <Text>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Le CV en A4 : l'en-tête, le parcours à gauche, et à droite une colonne
 * étroite avec les compétences, les outils et les prix.
 */
export function ResumeDocument({
  data,
  logos,
  portrait,
}: {
  data: ResumeData;
  logos: LogoImages;
  portrait: Buffer;
}) {
  const t = getMessages(data.locale).info;
  return (
    <Document
      title={`${data.name} · ${data.locale === "fr" ? "CV" : "Resume"}`}
      author={data.name}
      subject={data.jobTitle ?? undefined}
      language={data.locale}
    >
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View style={s.identity}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- image de PDF, pas une balise <img> */}
            <Image src={portrait} style={s.portrait} />
            <View>
              <View style={s.nameRow}>
                <Text style={s.name}>
                  {data.name}
                  {data.alias && <Text style={s.muted}> — {data.alias} </Text>}
                </Text>
                {data.alias && (
                  <>
                    <Stars />
                    <Text style={[s.name, s.muted]}>)</Text>
                  </>
                )}
              </View>
              {data.jobTitle && (
                <Text style={s.jobTitle}>{data.jobTitle.toLowerCase()}</Text>
              )}
            </View>
          </View>
          <View style={s.contacts}>
            <View style={s.contactRow}>
              <Pill icon={Globe02Icon} href={data.website.url}>
                <Text style={s.raised}>{data.website.label}</Text>
                <Icon icon={ArrowUpRight01Icon} size={8} />
              </Pill>
              <Pill icon={Mail01Icon} href={`mailto:${data.email}`}>
                <Text style={s.raised}>{data.email}</Text>
              </Pill>
            </View>
            <View style={s.contactRow}>
              <Pill icon={Location01Icon}>
                <Text style={s.raised}>{data.location}</Text>
              </Pill>
              <Pill icon={TranslateIcon}>
                <Text style={s.raised}>{data.languages.join(", ")}</Text>
              </Pill>
              {data.socials.map(({ platform, url }) => (
                <Link key={platform} src={url} style={s.social}>
                  <Svg
                    viewBox={SOCIAL_LOGOS[platform].viewBox}
                    width={10}
                    height={10}
                  >
                    {SOCIAL_LOGOS[platform].paths.map((path) => (
                      <Path key={path.d} {...path} />
                    ))}
                  </Svg>
                </Link>
              ))}
            </View>
          </View>
        </View>

        {data.bio && (
          <View style={s.bio}>
            {/* Une phrase par ligne (oré, 02/01). */}
            {data.bio.split(/(?<=[.!?])\s+/).map((sentence) => (
              <Text key={sentence}>{sentence}</Text>
            ))}
          </View>
        )}

        <View style={s.columns}>
          <View style={s.main}>
            {data.sections.map((section) => (
              <Section key={section.title} title={section.title}>
                <View style={s.entries}>
                  {section.entries.map((entry) => (
                    <Entry key={entry.id} entry={entry} logos={logos} />
                  ))}
                </View>
              </Section>
            ))}
          </View>
          <View style={s.aside}>
            <Section title={t.softSkills}>
              <Skills items={data.softSkills} icons={SOFT_SKILL_ICONS} />
            </Section>
            <Section title={t.skills}>
              <Skills items={data.skills} icons={SKILL_ICONS} />
            </Section>
            {data.tools.length > 0 && (
              <Section title={t.tools}>
                {/* En badges qui se suivent, logo devant (oré, 02/01). */}
                <View style={s.badges}>
                  {data.tools.map((tool) => {
                    const logo = tool.logoUrl ? logos.get(tool.logoUrl) : null;
                    return (
                      <View key={tool.name} style={s.badge} wrap={false}>
                        {logo && (
                          // eslint-disable-next-line jsx-a11y/alt-text -- image de PDF, pas une balise <img>
                          <Image src={logo} style={s.badgeLogo} />
                        )}
                        <Text style={s.raisedSmall}>{tool.name}</Text>
                      </View>
                    );
                  })}
                </View>
              </Section>
            )}
            {data.awards.length > 0 && (
              <Section title={t.awards}>
                <View style={s.entries}>
                  {data.awards.map((award) => (
                    <Entry key={award.id} entry={award} logos={logos} />
                  ))}
                </View>
              </Section>
            )}
          </View>
        </View>
      </Page>
    </Document>
  );
}
