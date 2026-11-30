import {
  AtSign,
  Building2,
  CalendarClock,
  FileText,
  Fingerprint,
  Globe2,
  Link2,
  Mail,
  MapPin,
  Phone,
  Server,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ENTITY_META } from "@/lib/entity-meta";
import type { EntityType } from "@/lib/types";

const ICONS: Record<EntityType, LucideIcon> = {
  person: UserRound,
  organization: Building2,
  domain: Globe2,
  ip: Server,
  email: Mail,
  phone: Phone,
  username: AtSign,
  wallet: Wallet,
  hash: Fingerprint,
  location: MapPin,
  document: FileText,
  event: CalendarClock,
  source: Link2,
};

export function EntityIcon({
  type,
  className,
}: {
  type: EntityType;
  className?: string;
}) {
  const Icon = ICONS[type] ?? FileText;
  return <Icon className={className} style={{ color: ENTITY_META[type]?.color }} />;
}
