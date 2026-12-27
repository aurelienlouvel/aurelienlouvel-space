import "server-only";
import type { Locale } from "@/i18n/locale";
import { getResumeData } from "./data";
import { resumePath } from "./path";
import { renderResume } from "./render";

export async function resumeResponse(locale: Locale): Promise<Response> {
  const data = await getResumeData(locale);
  if (!data) return new Response("Not found", { status: 404 });

  const pdf = await renderResume(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${resumePath(locale).slice(1)}"`,
    },
  });
}
