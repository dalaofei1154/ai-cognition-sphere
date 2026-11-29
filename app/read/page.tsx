import type { Metadata } from "next";
import ReadableIndex from "../readable-index";
import type { Lang } from "../cognition-model";

export const metadata: Metadata = {
  title: "Readable Index | AI Cognition Sphere",
  description: "Read plain-language explanations, definitions, and references for 201 AI concepts across eight layers, in English or Chinese. No WebGL required.",
};

type ReadableSpherePageProps = {
  searchParams?: Promise<{ lang?: string | string[] }>;
};

export default async function ReadableSpherePage({ searchParams }: ReadableSpherePageProps) {
  const params = await searchParams;
  const language: Lang = params?.lang === "zh" ? "zh" : "en";
  return <ReadableIndex language={language} />;
}
