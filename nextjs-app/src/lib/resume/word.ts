import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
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
import { richLines } from "./rich-text";

// Les gris `zinc` du site.
const ZINC = { 500: "71717B", 600: "52525C", 900: "18181B" };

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
  return new Paragraph({
    spacing: { before: pt(before) },
    ...options,
    children,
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
    dates ? [...children, run(`\t${dates}`, { color: ZINC[500] })] : children,
    { before, keepNext: true, style: dates ? DATED : undefined },
  );
}

function entryText(entry: ResumeEntry): Paragraph[] {
  return [
    datedLine(
      [
        run(entry.name, { bold: true, size: 16, color: ZINC[900] }),
        ...(entry.link
          ? [run("  "), link(entry.link, { color: ZINC[500] })]
          : []),
      ],
      entry.dates,
    ),
    ...entry.roles.flatMap((role, i) => [
      datedLine(
        [
          run(role.title),
          ...(role.detail
            ? [run(` · ${role.detail}`, { color: ZINC[500] })]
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
  return line([run(text, { bold: true, color: ZINC[500] })], {
    before,
    keepNext: true,
    spacing: { before: pt(before), after: pt(4) },
  });
}

function header(data: ResumeData): Table {
  // Que du texte dans le Word (oré, 30/12) : les réseaux sont des liens écrits, sans logo ni portrait.
  const socials = data.socials.map(({ platform, url }) =>
    link(
      { label: SOCIAL_LOGOS[platform].label, url },
      { size: 16, color: ZINC[900] },
    ),
  );
  const right = { alignment: AlignmentType.RIGHT };
  const separator = () => run("  ·  ", { color: ZINC[500] });

  return table(
    [195, WIDTH - 195],
    [
      new TableRow({
        children: [
          cell(
            195,
            [
              line([
                run(data.name.toLowerCase(), { size: 28, color: ZINC[900] }),
                ...(data.alias
                  ? [run(` — ${data.alias}`, { size: 28, color: ZINC[500] })]
                  : []),
              ]),
              ...(data.jobTitle
                ? [
                    line([
                      run(data.jobTitle.toLowerCase(), {
                        font: "Georgia",
                        italics: true,
                        size: 28,
                        color: ZINC[500],
                      }),
                    ]),
                  ]
                : []),
            ],
            { middle: true },
          ),
          cell(
            WIDTH - 195,
            [
              line(
                [
                  link(data.website, { size: 16, color: ZINC[900] }),
                  separator(),
                  link(
                    { label: data.email, url: `mailto:${data.email}` },
                    { size: 16, color: ZINC[900] },
                  ),
                ],
                right,
              ),
              line(
                [
                  run(data.location, { size: 16, color: ZINC[900] }),
                  separator(),
                  run(data.languages.join(", "), {
                    size: 16,
                    color: ZINC[900],
                  }),
                ],
                { ...right, before: 5 },
              ),
              ...(socials.length > 0
                ? [
                    line(
                      socials.flatMap((social, i) =>
                        i > 0 ? [separator(), social] : [social],
                      ),
                      { ...right, before: 5 },
                    ),
                  ]
                : []),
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
    title(t.softSkills, 0),
    ...list(data.softSkills),
    title(t.skills, 16),
    ...list(data.skills),
    ...(data.tools.length > 0
      ? [title(t.tools, 16), ...list(data.tools.map((tool) => tool.name))]
      : []),
    ...(data.awards.length > 0
      ? [
          title(t.awards, 16),
          ...data.awards.flatMap((award, i) => [
            line([run(award.name, { bold: true, color: ZINC[900] })], {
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
function columns(data: ResumeData): Table {
  const { gutter } = COLUMNS;
  const main = COLUMNS.logo + COLUMNS.main;
  const rows = data.sections.flatMap((section, i) => [
    [cell(main, [title(section.title, i > 0 ? 15 : 0)])],
    ...section.entries.map((entry, j) => {
      const before = j > 0 ? 9 : 0;
      return [
        cell(main, [...(before ? [spacer(before)] : []), ...entryText(entry)]),
      ];
    }),
  ]);

  return table(
    [main, gutter, COLUMNS.aside],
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
                {
                  type: TabStopType.RIGHT,
                  position: pt(COLUMNS.logo + COLUMNS.main),
                },
              ],
            },
          },
        ],
        default: {
          document: {
            run: {
              font: FONT,
              size: 14,
              color: ZINC[600],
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
            header(data),
            spacer(12),
            ...(data.bio
              ? [
                  line([run(data.bio, { size: 16 })], {
                    indent: { right: pt(WIDTH - 400) },
                  }),
                  spacer(14),
                ]
              : []),
            columns(data),
            // Word exige un paragraphe après un tableau : réduit, il ne crée pas de page.
            spacer(1),
          ],
        },
      ],
    }),
  );
}
