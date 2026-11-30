export type EntityType =
  | "person"
  | "organization"
  | "domain"
  | "ip"
  | "email"
  | "phone"
  | "username"
  | "wallet"
  | "hash"
  | "location"
  | "document"
  | "event"
  | "source";

export type EntityRisk = "low" | "medium" | "high";
export type EntityStatus = "unverified" | "confirmed" | "archived";
export type RelationConfidence = "low" | "medium" | "high";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  emailVerified: boolean;
}

export interface SubscriptionInfo {
  planId: string;
  status: "trialing" | "active" | "expired" | "canceled";
  interval: "month" | "year";
  provider: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
}

export interface AccessInfo {
  subscription: SubscriptionInfo | null;
  hasAccess: boolean;
  isTrialing: boolean;
  daysLeft: number | null;
}

export interface Investigation {
  id: string;
  userId: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvestigationSummary extends Investigation {
  noteCount: number;
  entityCount: number;
  relationCount: number;
}

export interface Note {
  id: string;
  investigationId: string;
  title: string;
  content: string;
  folder: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  entityIds: string[];
}

export interface Entity {
  id: string;
  investigationId: string;
  type: EntityType;
  name: string;
  aliases: string[];
  description: string;
  status: EntityStatus;
  risk: EntityRisk;
  attributes: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface Relation {
  id: string;
  investigationId: string;
  sourceId: string;
  targetId: string;
  label: string;
  confidence: RelationConfidence;
  createdAt: string;
}

export interface InvestigationData {
  investigation: Investigation;
  notes: Note[];
  entities: Entity[];
  relations: Relation[];
}

export interface FrameworkNode {
  id: string;
  label: string;
  url?: string;
  children: FrameworkNode[];
}

export interface DashboardData {
  investigations: InvestigationSummary[];
  recentNotes: Array<Pick<Note, "id" | "title" | "investigationId" | "updatedAt"> & {
    investigationName: string;
  }>;
  totals: {
    investigations: number;
    notes: number;
    entities: number;
    highRisk: number;
  };
}

export interface SearchResults {
  investigations: Array<{ id: string; name: string; description: string }>;
  notes: Array<{ id: string; title: string; investigationId: string; investigationName: string }>;
  entities: Array<{
    id: string;
    name: string;
    type: EntityType;
    investigationId: string;
    investigationName: string;
  }>;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  status: string;
  interval: string;
  provider: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}
