import type { Metadata } from "next";
import { SettingsForms } from "@/components/app/settings-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Настройки" };
export const runtime = "nodejs";

export default async function SettingsPage() {
  const user = await requireUser();
  return <SettingsForms user={user} />;
}
