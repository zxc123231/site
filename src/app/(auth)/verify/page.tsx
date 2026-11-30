import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyForm } from "@/components/auth/verify-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Подтверждение почты",
  description: "Введите код из письма, чтобы завершить регистрацию в DrosGraph.",
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; code?: string; sent?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <VerifyForm
      initialEmail={params.email ?? ""}
      initialCode={params.code}
      mailFailed={params.sent === "0"}
    />
  );
}
