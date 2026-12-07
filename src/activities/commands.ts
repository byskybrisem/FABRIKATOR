import type { Game, Arg } from "../workshop.ts";
import { marketCommand, marketTick, marketDue } from "./market.ts";
import { fairCommand, fairTick } from "./fair.ts";
import { auditCommand, auditTick } from "./audit.ts";

export type ActCommand =
  | "actMarketInspect" | "actMarketBuy" | "actBid" | "actWait" | "actWithdraw"
  | "actFairEnter"
  | "actAuditStart" | "actAuditLook" | "actAuditDetail" | "actAuditDecide" | "actAuditClose"
  | "actTick";
export const ACT_COMMANDS: ActCommand[] = [
  "actMarketInspect", "actMarketBuy", "actBid", "actWait", "actWithdraw",
  "actFairEnter",
  "actAuditStart", "actAuditLook", "actAuditDetail", "actAuditDecide", "actAuditClose",
  "actTick",
];
export type ActArg = { act?: Record<string, string | number> };

export function actTick(g: Game, now: number): void {
  marketTick(g, now);
  fairTick(g, now);
  auditTick(g, now);
}
/** Bekleyen otomatik etkinlik adımı var mı (geçmiş günden çözülmemiş ihale). */
export function actDue(g: Game, now: number): boolean {
  return marketDue(g, now) || fairDue(g, now) || auditDue(g, now);
}
const fairDue = (_g: Game, _now: number) => false;
const auditDue = (_g: Game, _now: number) => false;
/** Komutu ilgili modüle yönlendirir; boş olmayan ileti hata olarak fırlatılır. */
export function actCommand(g: Game, cmd: ActCommand, now: number, arg: Arg): string {
  let msg = "";
  switch (cmd) {
    case "actTick": actTick(g, now); return "";
    case "actMarketInspect": case "actMarketBuy": case "actBid": case "actWait": case "actWithdraw":
      msg = marketCommand(g, cmd, now, arg); break;
    case "actFairEnter":
      msg = fairCommand(g, cmd, now, arg); break;
    default:
      msg = auditCommand(g, cmd, now, arg);
  }
  if (msg) throw new Error(msg);
  return msg;
}
