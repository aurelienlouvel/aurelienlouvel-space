import type { Metadata } from "next";
import { ProjectPage, projectStaticParams } from "@/components/pages/ProjectPage";
import { localeAlternates } from "@/i18n/metadata";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;
export const generateStaticParams = projectStaticParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { alternates: localeAlternates(`/work/${slug}`, "en") };
}

export default function Page({ params }: Props) {
  return <ProjectPage params={params} locale="en" />;
}
