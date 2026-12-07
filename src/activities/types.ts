export type Grade = "A" | "B" | "C" | "D";
export type Defect = "bearing" | "hydraulic" | "electric";
export type UsedInfo = { grade: Grade; risk: number; life: number; defect?: Defect };
export type AuctionRival = { name: string; cap: number; style: "agresif" | "temkinli" | "blofcu"; out: boolean };
export type Auction = {
  id: string;
  day: number;
  machine: string;
  bid: number;
  leader: "me" | number;
  rivals: AuctionRival[];
  round: number;
  done: boolean;
  won?: boolean;
};
export type FairDesign = { cat: string; quality: number; durability: number; innovation: number; budget: number };
export type FairResult = { rank: number; field: number; scores: Record<string, number>; prize: number; reward: string | null };
export type FairEntry = {
  id: string;
  closes: number;
  design: FairDesign;
  spent: number;
  result: FairResult | null;
  /** Girişte sabitlenen fuar seviyesi, prestij bayrağı ve bütçe kademesi. */
  lv?: number;
  pres?: boolean;
  tier?: number;
};
export type AuditKind = "wear" | "neglect" | "plantWear" | "stock" | "storage" | "energy" | "efficiency" | "safety";
export type AuditFinding = { id: string; kind: AuditKind; area: string; target: string; sev: number; fixCost: number };
export type AuditDecision = "fix" | "defer" | "ignore";
export type AuditRun = {
  day: number;
  started: number;
  points: number;
  actions: number;
  budget: number;
  revealed: string[];
  detailed: string[];
  decisions: Record<string, AuditDecision>;
  closed: boolean;
  /** Denetim başında sabitlenen bulgular. */
  found?: AuditFinding[];
  /** İncelenen alanlar. */
  looked?: string[];
};
export type AuditSummary = { day: number; score: number; fixed: number; deferred: number; missed: number };
export type Act = {
  v: 1;
  costs: number;
  prizes: number;
  market: { inspected: string[]; bought: string[]; auction: Auction | null; vouchers: number };
  fair: { entries: FairEntry[] };
  audit: { day: number; run: AuditRun | null; history: AuditSummary[] };
  boosts: { wearUntil: number; energyUntil: number; qualityUntil: number };
};
