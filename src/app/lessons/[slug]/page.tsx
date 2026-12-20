import { notFound } from "next/navigation";
import { LessonView } from "@/components/LessonView";
import { LESSONS, lessonBySlug } from "@/lib/lessons";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const lesson = lessonBySlug((await params).slug);
  return { title: lesson ? `${lesson.title} · Paper Hands` : "Lesson · Paper Hands" };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!lessonBySlug(slug)) notFound();
  return <LessonView slug={slug} />;
}
