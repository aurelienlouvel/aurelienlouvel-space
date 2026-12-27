import { getResumeData } from "@/lib/resume/data";
import { renderResume } from "@/lib/resume/render";

// Même fraîcheur que /info : le CV suit le contenu de Sanity.
export const dynamic = "force-static";
export const revalidate = 60;

export async function GET() {
  const data = await getResumeData();
  if (!data) return new Response("Not found", { status: 404 });

  const pdf = await renderResume(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="aurelien-louvel-resume-en.pdf"',
    },
  });
}
