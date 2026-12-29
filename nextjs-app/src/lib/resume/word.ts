import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
  type IParagraphOptions,
  type IRunOptions,
  type ParagraphChild,
} from "docx";
import { getMessages } from "@/i18n/messages";
import { SOCIAL_LOGOS } from "@/lib/social-logos";
import type { ResumeData, ResumeEntry, ResumeLink } from "./data";
import {
  loadLogos,
  loadPortrait,
  loadSocialLogo,
  type LogoImages,
} from "./images";
import { richLines } from "./rich-text";

// Les gris `stone` du site.
const STONE = { 500: "79716B", 600: "57534D", 900: "1C1917" };

// Présente sur tous les postes : la police du site ne le serait pas chez qui ouvre le fichier.
const FONT = "Arial";

/** Points → vingtièmes de point, l'unité de Word. */
const pt = (points: number) => Math.round(points * 20);

// La grille du PDF, en points : logo, parcours, gouttière, colonne étroite.
const COLUMNS = { logo: 30, main: 343, gutter: 28, aside: 114 };
const PAGE = { width: 595.3, height: 841.9, marginX: 40, marginY: 30 };
const WIDTH = COLUMNS.logo + COLUMNS.main + COLUMNS.gutter + COLUMNS.aside;

const NONE = { style: BorderStyle.NONE, size: 0, color: "auto" };
const NO_BORDERS = {
  top: NONE,
  bottom: NONE,
  left: NONE,
  right: NONE,
  insideHorizontal: NONE,
  insideVertical: NONE,
};

function run(text: string, options: IRunOptions = {}): TextRun {
  return new TextRun({ text, ...options });
}

function link(
  { label, url }: ResumeLink,
  options: IRunOptions = {},
): ExternalHyperlink {
  return new ExternalHyperlink({ link: url, children: [run(label, options)] });
}

function line(
  children: ParagraphChild[],
  { before = 0, ...options }: IParagraphOptions & { before?: number } = {},
): Paragraph {
  return new Paragraph({ spacing: { before: pt(before) }, ...options, children });
}

/** Largeur et hauteur d'un PNG, lues dans son en-tête. */
function pngSize(image: Buffer) {
  return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
}

/** Une image contenue dans un carré de `box` points. */
function picture(image: Buffer, box: number, name: string): ImageRun {
  const { width, height } = pngSize(image);
  const scale = (box * (96 / 72)) / Math.max(width, height);
  return new ImageRun({
    type: "png",
    data: image,
    transformation: {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    },
    altText: { name, title: name, description: name },
  });
}

function cell(
  width: number,
  children: (Paragraph | Table)[],
  options: { rowSpan?: number; columnSpan?: number; middle?: boolean } = {},
): TableCell {
  return new TableCell({
    width: { size: pt(width), type: WidthType.DXA },
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    borders: NO_BORDERS,
    rowSpan: options.rowSpan,
    columnSpan: options.columnSpan,
    verticalAlign: options.middle ? VerticalAlignTable.CENTER : undefined,
    children: children.length > 0 ? children : [line([])],
  });
}

function table(columns: number[], rows: TableRow[]): Table {
  return new Table({
    width: { size: pt(WIDTH), type: WidthType.DXA },
    columnWidths: columns.map(pt),
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows,
  });
}

function richText(value: unknown[] | null): Paragraph[] {
  return richLines(value).map(({ bullet, first, spans }) =>
    line(
      [
        ...(bullet ? [run("•\t")] : []),
        ...spans.map(({ text, bold, href }) =>
          href
            ? link({ label: text, url: href }, { bold, underline: {} })
            : run(text, { bold }),
        ),
      ],
      {
        before: first ? 2 : 0,
        ...(bullet && {
          indent: { left: pt(8), hanging: pt(8) },
          tabStops: [{ type: TabStopType.LEFT, position: pt(8) }],
        }),
      },
    ),
  );
}

/** Style des lignes datées. L'aperçu du site s'en sert aussi (`ResumePreview.tsx`). */
const DATED = "dated";

/** Un texte à gauche, des dates à droite de la colonne. */
function datedLine(
  children: ParagraphChild[],
  dates: string | null,
  before = 0,
): Paragraph {
  return line(
    dates
      ? [...children, run(`\t${dates}`, { color: STONE[500] })]
      : children,
    { before, keepNext: true, style: dates ? DATED : undefined },
  );
}

function entryText(entry: ResumeEntry): Paragraph[] {
  return [
    datedLine(
      [
        run(entry.name, { bold: true, size: 16, color: STONE[900] }),
        ...(entry.link
          ? [run("  "), link(entry.link, { color: STONE[500] })]
          : []),
      ],
      entry.dates,
    ),
    ...entry.roles.flatMap((role, i) => [
      datedLine(
        [
          run(role.title),
          ...(role.detail
            ? [run(` · ${role.detail}`, { color: STONE[500] })]
            : []),
        ],
        role.dates,
        i > 0 ? 4 : 0,
      ),
      ...richText(role.description),
    ]),
    ...richText(entry.description),
  ];
}

function title(text: string, before: number): Paragraph {
  return line([run(text, { bold: true, color: STONE[500] })], {
    before,
    keepNext: true,
    spacing: { before: pt(before), after: pt(4) },
  });
}

async function header(data: ResumeData, portrait: Buffer): Promise<Table> {
  const socials = await Promise.all(
    data.socials.map(async ({ platform, url }) => {
      const logo = await loadSocialLogo(platform);
      return new ExternalHyperlink({
        link: url,
        children: [picture(logo, 10, SOCIAL_LOGOS[platform].label)],
      });
    }),
  );
  const right = { alignment: AlignmentType.RIGHT };
  const separator = () => run("  ·  ", { color: STONE[500] });

  return table(
    [60, 195, WIDTH - 255],
    [
      new TableRow({
        children: [
          cell(60, [line([picture(portrait, 48, data.name)])], { middle: true }),
          cell(
            195,
            [
              line([
                run(data.name.toLowerCase(), { size: 28, color: STONE[900] }),
                ...(data.alias
                  ? [run(` — ${data.alias}`, { size: 28, color: STONE[500] })]
                  : []),
              ]),
              ...(data.jobTitle
                ? [
                    line([
                      run(data.jobTitle.toLowerCase(), {
                        font: "Georgia",
                        italics: true,
                        size: 28,
                        color: STONE[500],
                      }),
                    ]),
                  ]
                : []),
            ],
            { middle: true },
          ),
          cell(
            WIDTH - 255,
            [
              line(
                [
                  link(data.website, { size: 16, color: STONE[900] }),
                  separator(),
                  link(
                    { label: data.email, url: `mailto:${data.email}` },
                    { size: 16, color: STONE[900] },
                  ),
                ],
                right,
              ),
              line(
                [
                  run(data.location, { size: 16, color: STONE[900] }),
                  separator(),
                  run(data.languages.join(", "), {
                    size: 16,
                    color: STONE[900],
                  }),
                  ...socials.flatMap((social) => [run("   "), social]),
                ],
                { ...right, before: 5 },
              ),
            ],
            { middle: true },
          ),
        ],
      }),
    ],
  );
}

function aside(data: ResumeData): Paragraph[] {
  const t = getMessages(data.locale).info;
  const list = (items: string[]) => items.map((item) => line([run(item)]));
  return [
    title(t.skills, 0),
    ...list(data.skills),
    ...(data.tools.length > 0 ? [title(t.tools, 16), ...list(data.tools)] : []),
    ...(data.awards.length > 0
      ? [
          title(t.awards, 16),
          ...data.awards.flatMap((award, i) => [
            line([run(award.name, { bold: true, color: STONE[900] })], {
              before: i > 0 ? 5 : 0,
            }),
            ...award.roles.map((role) =>
              line([
                run([role.title, role.detail].filter(Boolean).join(" · ")),
              ]),
            ),
          ]),
        ]
      : []),
  ];
}

/** Le parcours, une ligne de tableau par entrée ; la colonne de droite les longe toutes. */
function columns(data: ResumeData, logos: LogoImages): Table {
  const { logo, main, gutter } = COLUMNS;
  const rows = data.sections.flatMap((section, i) => [
    [cell(logo + main, [title(section.title, i > 0 ? 15 : 0)], { columnSpan: 2 })],
    ...section.entries.map((entry, j) => {
      const image = entry.logoUrl ? logos.get(entry.logoUrl) : null;
      const before = j > 0 ? 9 : 0;
      const [first, ...rest] = entryText(entry);
      return [
        cell(logo, [
          line(
            [
              image
                ? picture(image, 20, entry.name)
                : run(entry.name.charAt(0), { bold: true, size: 20 }),
            ],
            { before },
          ),
        ]),
        cell(main, [...(before ? [spacer(before)] : []), first, ...rest]),
      ];
    }),
  ]);

  return table(
    [logo, main, gutter, COLUMNS.aside],
    rows.map(
      (cells, i) =>
        new TableRow({
          cantSplit: true,
          children:
            i === 0
              ? [
                  ...cells,
                  cell(gutter, [], { rowSpan: rows.length }),
                  cell(COLUMNS.aside, aside(data), { rowSpan: rows.length }),
                ]
              : cells,
        }),
    ),
  );
}

/** Un blanc de hauteur exacte. */
function spacer(height: number): Paragraph {
  return new Paragraph({
    spacing: { line: pt(height), lineRule: "exact" },
    children: [],
  });
}

/** Le CV en Word : le contenu et la grille du PDF, dans un fichier qui se modifie. */
export async function renderWord(data: ResumeData): Promise<Buffer> {
  const [logos, portrait] = await Promise.all([loadLogos(data), loadPortrait()]);

  return Packer.toBuffer(
    new Document({
      title: `${data.name} · ${data.locale === "fr" ? "CV" : "Resume"}`,
      creator: data.name,
      description: data.jobTitle ?? undefined,
      styles: {
        paragraphStyles: [
          {
            id: DATED,
            name: "Dated line",
            paragraph: {
              tabStops: [
                { type: TabStopType.RIGHT, position: pt(COLUMNS.main) },
              ],
            },
          },
        ],
        default: {
          document: {
            run: {
              font: FONT,
              size: 14,
              color: STONE[600],
              language: { value: data.locale === "fr" ? "fr-FR" : "en-US" },
            },
            paragraph: { 
              // Interligne en 240ᵉˢ de ligne. Sans `auto`, Word le lirait en hauteur fixe et rognerait les logos.
              spacing: { before: 0, after: 0, line: 304, lineRule: "auto" },
            },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              size: { width: pt(PAGE.width), height: pt(PAGE.height) },
              margin: {
                top: pt(PAGE.marginY),
                bottom: pt(PAGE.marginY),
                left: pt(PAGE.marginX),
                right: pt(PAGE.marginX),
              },
            },
          },
          children: [
            await header(data, portrait),
            spacer(12),
            ...(data.bio
              ? [
                  line([run(data.bio, { size: 16 })], {
                    indent: { right: pt(WIDTH - 400) },
                  }),
                  spacer(14),
                ]
              : []),
            columns(data, logos),
            // Word exige un paragraphe après un tableau : réduit, il ne crée pas de page.
            spacer(1),
          ],
        },
      ],
    }),
  );
}
