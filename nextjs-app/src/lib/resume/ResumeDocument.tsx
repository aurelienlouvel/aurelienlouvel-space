import type { ReactNode } from "react";
import {
  ArrowUpRight01Icon,
  Globe02Icon,
  Location01Icon,
  Mail01Icon,
  TranslateIcon,
} from "@hugeicons/core-free-icons";
import {
  Circle,
  Document,
  Image,
  Link,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { getMessages } from "@/i18n/messages";
import { SOCIAL_LOGOS } from "@/lib/social-logos";
import type { ResumeData, ResumeEntry } from "./data";

export type LogoImages = Map<string, Buffer | null>;

// Les gris `stone` du site.
const STONE = {
  100: "#f5f5f4",
  200: "#e7e5e4",
  500: "#79716b",
  600: "#57534d",
  900: "#1c1917",
};

// La grille : le parcours à gauche, une colonne étroite à droite. Un texte n'est
// jamais plus large que `MEASURE`.
const ASIDE_WIDTH = 114;
const MEASURE = 326;
const LOGO = 20;

const s = StyleSheet.create({
  page: {
    paddingVertical: 32,
    paddingHorizontal: 40,
    fontFamily: "Neue Montreal",
    fontSize: 7.5,
    lineHeight: 1.38,
    color: STONE[600],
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
    color: STONE[900],
  },
  jobTitle: {
    fontFamily: "Instrument Serif",
    fontStyle: "italic",
    fontSize: 16,
    lineHeight: 1.2,
    color: STONE[500],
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
    backgroundColor: STONE[100],
    color: STONE[900],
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
    backgroundColor: STONE[100],
  },
  bio: { marginTop: 16, maxWidth: 400, fontSize: 8.5 },
  columns: { flexGrow: 1, flexDirection: "row", columnGap: 34, marginTop: 20 },
  // Une page pleine : les sections se partagent l'espace libre.
  main: { flex: 1, justifyContent: "space-between" },
  aside: {
    width: ASIDE_WIDTH,
    justifyContent: "space-between",
    fontSize: 7,
  },
  title: {
    marginBottom: 7,
    fontFamily: "Neue Montreal",
    fontSize: 7.5,
    fontWeight: 500,
    color: STONE[500],
  },
  entries: { rowGap: 10.5 },
  list: { rowGap: 0.8 },
  entry: { flexDirection: "row", columnGap: 10 },
  logo: { width: LOGO, height: LOGO, borderRadius: 6.5, objectFit: "contain" },
  initial: {
    width: LOGO,
    height: LOGO,
    borderRadius: 6.5,
    paddingTop: 4,
    textAlign: "center",
    fontWeight: 700,
    color: STONE[500],
    backgroundColor: STONE[200],
  },
  body: { flex: 1 },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: 12,
  },
  entryName: { fontSize: 8.5, fontWeight: 700, color: STONE[900] },
  muted: { color: STONE[500] },
  link: {
    fontWeight: 400,
    fontSize: 7.5,
    color: STONE[500],
    textDecoration: "none",
  },
  dates: { flexShrink: 0, fontWeight: 500, color: STONE[500] },
  bullet: { flexDirection: "row", columnGap: 5, maxWidth: MEASURE },
  paragraph: { marginTop: 3, maxWidth: MEASURE },
  strong: { fontWeight: 700 },
  inlineLink: { color: STONE[600], textDecoration: "underline" },
});

type IconData = typeof Globe02Icon;

/** Une icône HugeIcons, redessinée avec les formes du PDF. */
function Icon({ icon, size = 9 }: { icon: IconData; size?: number }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      {icon.map(([tag, attrs], i) => {
        const stroke = {
          stroke: STONE[500],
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

type Span = { text?: string; marks?: string[] };
type Block = {
  _type?: string;
  _key?: string;
  listItem?: string;
  children?: Span[];
  markDefs?: { _key: string; href?: string }[];
};

/** Portable Text : paragraphes, puces, gras et liens. */
function RichText({ value }: { value: unknown[] | null }) {
  const blocks = ((value ?? []) as Block[]).filter(
    (block) =>
      block._type === "block" && block.children?.some((c) => c.text?.trim()),
  );
  return blocks.flatMap((block, i) => {
    // Le schéma n'a pas de listes : les puces sont des lignes « • … » dans un
    // paragraphe. Chacune garde son retrait quand elle passe à la ligne.
    const lines = block.children
      ?.map((span) => span.text)
      .join("")
      .split("\n");
    if (
      block.children?.length === 1 &&
      lines?.every((line) => line.startsWith("• "))
    ) {
      return lines.map((line, j) => (
        <View
          key={`${block._key ?? i}-${j}`}
          style={[s.bullet, { marginTop: j === 0 ? 3 : 0.5 }]}
        >
          <Text>•</Text>
          <Text style={{ flex: 1 }}>{line.slice(2)}</Text>
        </View>
      ));
    }
    return (
      <Text key={block._key ?? i} style={s.paragraph}>
        {block.listItem ? "•  " : ""}
        {block.children?.map((span, j) => {
          const style = span.marks?.includes("strong") ? s.strong : {};
          const href = block.markDefs?.find((def) =>
            span.marks?.includes(def._key),
          )?.href;
          return href ? (
            <Link key={j} src={href} style={[s.inlineLink, style]}>
              {span.text}
            </Link>
          ) : (
            <Text key={j} style={style}>
              {span.text}
            </Text>
          );
        })}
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

function List({ items }: { items: string[] }) {
  return (
    <View style={s.list}>
      {items.map((item) => (
        <Text key={item}>{item}</Text>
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
              <Text style={s.name}>
                {data.name.toLowerCase()}
                {data.alias && <Text style={s.muted}> — {data.alias}</Text>}
              </Text>
              {data.jobTitle && (
                <Text style={s.jobTitle}>{data.jobTitle.toLowerCase()}</Text>
              )}
            </View>
          </View>
          <View style={s.contacts}>
            <View style={s.contactRow}>
              <Pill icon={Globe02Icon} href={data.website.url}>
                <Text>{data.website.label}</Text>
                <Icon icon={ArrowUpRight01Icon} size={8} />
              </Pill>
              <Pill icon={Mail01Icon} href={`mailto:${data.email}`}>
                <Text>{data.email}</Text>
              </Pill>
            </View>
            <View style={s.contactRow}>
              <Pill icon={Location01Icon}>
                <Text>{data.location}</Text>
              </Pill>
              <Pill icon={TranslateIcon}>
                <Text>{data.languages.join(", ")}</Text>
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

        {data.bio && <Text style={s.bio}>{data.bio}</Text>}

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
            <Section title={t.skills}>
              <List items={data.skills} />
            </Section>
            {data.tools.length > 0 && (
              <Section title={t.tools}>
                <List items={data.tools} />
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
