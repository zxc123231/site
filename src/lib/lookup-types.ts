export type LookupKind = "dns" | "domain" | "ip";
export type DnsRecordType = "A" | "AAAA" | "MX" | "TXT" | "NS" | "CNAME" | "SOA";

export interface LookupRecord {
  type: string;
  value: string;
  ttl?: number;
}

export interface LookupEvent {
  action: string;
  date: string;
}

export interface LookupResult {
  kind: LookupKind;
  query: string;
  title: string;
  source: string;
  fetchedAt: string;
  summary: Array<{ label: string; value: string }>;
  records: LookupRecord[];
  events: LookupEvent[];
  statuses: string[];
  raw: unknown;
}
