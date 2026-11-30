import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser } from "@/lib/auth";
import { getPlan } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Создать аккаунт",
  description: "Начните бесплатный период в DrosGraph — OSINT-пространстве для аналитиков.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; interval?: string; next?: string }>;
}) {
  const params = await searchParams;
  const plan = params.plan ? getPlan(params.plan) : undefined;
  const interval = params.interval === "year" ? "year" : "month";
  const nextPath =
    params.next && /^\/(?!\/)/.test(params.next)
      ? params.next
      : plan
        ? `/billing?plan=${plan.id}&interval=${interval}&welcome=1`
        : "/dashboard?welcome=1";

  const user = await getCurrentUser();
  if (user) redirect(nextPath);

  return <RegisterForm planName={plan?.name} redirectTo={nextPath} />;
}
