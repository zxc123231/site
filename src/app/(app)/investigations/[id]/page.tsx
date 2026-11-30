import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvestigationWorkspace } from "@/components/app/investigation-workspace";
import { requireUser } from "@/lib/auth";
import { getFrameworkTree, getInvestigationData } from "@/lib/data";
import { getAccessInfo } from "@/lib/subscription";

export const runtime = "nodejs";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; note?: string; entity?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const data = getInvestigationData(user.id, id);
  return { title: data ? data.investigation.name : "Исследование" };
}

export default async function InvestigationPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser();
  const access = getAccessInfo(user.id);
  const data = getInvestigationData(user.id, id);
  if (!data) notFound();
  const framework = getFrameworkTree(user.id, id);

  return (
    <InvestigationWorkspace
      initialData={data}
      access={access}
      initialTab={query.tab}
      initialNote={query.note}
      initialEntity={query.entity}
      initialFramework={framework}
    />
  );
}
