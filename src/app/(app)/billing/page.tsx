import type { Metadata } from "next";
import { BillingManager } from "@/components/app/billing-manager";
import { requireUser } from "@/lib/auth";
import { getAccessInfo } from "@/lib/subscription";

export const metadata: Metadata = { title: "Подписка" };
export const runtime = "nodejs";

export default async function BillingPage() {
  const user = await requireUser();
  const access = getAccessInfo(user.id);
  return <BillingManager access={access} />;
}
