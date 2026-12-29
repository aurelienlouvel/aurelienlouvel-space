import { resumeResponse } from "@/lib/resume/response";

// Même fraîcheur que /info : le CV suit le contenu de Sanity.
export const dynamic = "force-static";
export const revalidate = 60;

export function GET() {
  return resumeResponse("en", "docx");
}
