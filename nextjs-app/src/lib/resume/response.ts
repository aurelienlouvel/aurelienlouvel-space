import "server-only";
import type { Locale } from "@/i18n/locale";
import { getResumeData } from "./data";
import { resumePath, type ResumeFormat } from "./path";
import { renderPdf } from "./pdf";
import { renderWord } from "./word";

const FORMATS = {
  pdf: { render: renderPdf, type: "application/pdf" },
  docx: {
    render: renderWord,
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
};

export async function resumeResponse(
  locale: Locale,
  format: ResumeFormat,
): Promise<Response> {
  const data = await getResumeData(locale);
  if (!data) return new Response("Not found", { status: 404 });

  const { render, type } = FORMATS[format];
  return new Response(new Uint8Array(await render(data)), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${resumePath(locale, format).slice(1)}"`,
    },
  });
}
