import type { Metadata } from "next";
import { BillingManager } from "@/components/app/billing-manager";
import { requireUser } from "@/lib/auth";
import { paymentsMode } from "@/lib/payments";
import { getAccessInfo } from "@/lib/subscription";

export const metadata: Metadata = { title: "Подписка" };
export const runtime = "nodejs";

const PAYMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const user = await requireUser();
  const access = getAccessInfo(user.id);
  const params = await searchParams;
  const returnedPaymentId =
    params.payment && PAYMENT_ID.test(params.payment) ? params.payment : null;

  return (
    <BillingManager
      access={access}
      mode={paymentsMode()}
      returnedPaymentId={returnedPaymentId}
    />
  );
}
