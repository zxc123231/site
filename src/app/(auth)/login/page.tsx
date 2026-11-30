import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser, getDemoUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Вход",
  description: "Войдите в рабочее пространство DrosGraph.",
};

function safeNext(value: string | undefined): string {
  if (!value) return "/dashboard";
  return /^\/(?!\/)/.test(value) ? value : "/dashboard";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const demoEnabled = process.env.DEMO_MODE !== "false" && Boolean(getDemoUser());

  return <LoginForm demoEnabled={demoEnabled} nextPath={safeNext(params.next)} />;
}
