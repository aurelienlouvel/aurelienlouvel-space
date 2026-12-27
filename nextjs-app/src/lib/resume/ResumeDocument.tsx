import {
  Document,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { ResumeData, ResumeEntry } from "./data";

export type LogoImages = Map<string, Buffer | null>;

// Les gris `stone` du site.
const STONE = {
  50: "#fafaf9",
  200: "#e7e5e4",
  500: "#79716b",
  600: "#57534d",
  900: "#1c1917",
};

const LABEL_WIDTH = 92;
const LOGO = 22;

const s = StyleSheet.create({
  page: {
    paddingVertical: 32,
    paddingHorizontal: 40,
    fontFamily: "Neue Montreal",
    fontSize: 9,
    lineHeight: 1.35,
    color: STONE[600],
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  name: {
    fontSize: 24,
    lineHeight: 1.1,
    fontWeight: 700,
    letterSpacing: -0.6,
    color: STONE[900],
  },
  jobTitle: { marginTop: 3, fontSize: 12, color: STONE[500] },
  signature: { height: 20, width: 20 * (640 / 240) },
  intro: {
    marginTop: 12,
    paddingTop: 11,
    paddingBottom: 9,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: STONE[50],
  },
  contacts: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 2 },
  contact: { fontWeight: 500, color: STONE[900], textDecoration: "none" },
  section: { flexDirection: "row", marginTop: 13 },
  label: {
    width: LABEL_WIDTH,
    paddingTop: 0.5,
    fontSize: 10,
    fontWeight: 700,
    color: STONE[900],
  },
  entries: { flex: 1, rowGap: 6.5 },
  entry: { flexDirection: "row", columnGap: 9 },
  logo: { width: LOGO, height: LOGO, borderRadius: 7, objectFit: "contain" },
  initial: {
    width: LOGO,
    height: LOGO,
    borderRadius: 7,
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
  entryName: { fontSize: 10, fontWeight: 700, color: STONE[900] },
  muted: { color: STONE[500] },
  link: { fontWeight: 400, fontSize: 9, color: STONE[500], textDecoration: "none" },
  dates: { flexShrink: 0, fontWeight: 500, color: STONE[500] },
  strong: { fontWeight: 700 },
  inlineLink: { color: STONE[600], textDecoration: "underline" },
});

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
  return blocks.map((block, i) => (
    <Text key={block._key ?? i} style={{ marginTop: 2 }}>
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
  ));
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
          <View key={role.id} style={i > 0 ? { marginTop: 3 } : {}}>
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

/** Le CV en A4 : l'en-tête, puis les sections de /info dans le même ordre. */
export function ResumeDocument({
  data,
  logos,
  signature,
}: {
  data: ResumeData;
  logos: LogoImages;
  signature: Buffer;
}) {
  return (
    <Document
      title={`${data.name} · Resume`}
      author={data.name}
      subject={data.jobTitle ?? undefined}
      language="en"
    >
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            <Text style={s.name}>{data.name}</Text>
            {data.jobTitle && (
              <Text style={s.jobTitle}>
                {data.jobTitle}
                {data.city && <Text style={s.muted}> · {data.city}</Text>}
              </Text>
            )}
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- image de PDF, pas une balise <img> */}
          <Image src={signature} style={s.signature} />
        </View>

        <View style={s.intro}>
          {data.bio && <Text style={{ marginBottom: 6 }}>{data.bio}</Text>}
          <View style={s.contacts}>
            {data.links.map((link) => (
              <Link key={link.url} src={link.url} style={s.contact}>
                {link.label}
              </Link>
            ))}
          </View>
        </View>

        {data.sections.map((section) => (
          <View key={section.title} style={s.section}>
            <Text style={s.label}>{section.title}</Text>
            <View style={s.entries}>
              {section.entries.map((entry) => (
                <Entry key={entry.id} entry={entry} logos={logos} />
              ))}
            </View>
          </View>
        ))}

        {data.tools.length > 0 && (
          <View style={s.section} wrap={false}>
            <Text style={s.label}>Tools</Text>
            <View style={{ flex: 1, rowGap: 1 }}>
              {data.tools.map((group) => (
                <View
                  key={group.name ?? "others"}
                  style={{ flexDirection: "row", columnGap: 9 }}
                >
                  {group.name && (
                    <Text style={[s.muted, { width: 66 }]}>{group.name}</Text>
                  )}
                  <Text style={{ flex: 1 }}>{group.tools.join(", ")}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Page>
    </Document>
  );
}
