import type { ActiveMembership } from "../context/MembershipContext";
import type { PurchaseRecord } from "./purchaseHistoryService";

export const programDetailsPath = (id: string) => `/my-programs/${encodeURIComponent(id)}`;
export const programSchedulePath = (program: string) => `/schedule?program=${encodeURIComponent(program)}`;
export const programPlansPath = (program: string, planCode: string) => `/membership-plans?program=${encodeURIComponent(program)}&plan=${encodeURIComponent(planCode)}`;
export function groupPrograms(memberships: ActiveMembership[], history: PurchaseRecord[]) {
  const groups = new Map<string, {members: ActiveMembership[]; future: PurchaseRecord[]}>();
  const group = (program: string) => {
    let value = groups.get(program);
    if (!value) { value = {members: [], future: []}; groups.set(program, value); }
    return value;
  };
  const seen = new Set<string>();
  for (const m of memberships) {
    if (seen.has(m.enrollmentId)) continue;
    seen.add(m.enrollmentId); group(m.program).members.push(m);
  }
  for (const p of history) {
    if (p.status !== "Scheduled" || p.paymentStatus !== "Paid" || seen.has(p.enrollmentId)) continue;
    seen.add(p.enrollmentId); group(p.program).future.push(p);
  }
  return Array.from(groups, ([program,g]) => ({program,
    members: g.members.slice().sort((a,b)=>Number(b.status==="Active")-Number(a.status==="Active")||(a.startDate||"9999").localeCompare(b.startDate||"9999")),
    future: g.future.slice().sort((a,b)=>(a.startDate||"9999").localeCompare(b.startDate||"9999"))}));
}
export function isTrainerPending(m: ActiveMembership) {
  return m.status === "Scheduled" && ["group","group-plus","focus","coach"].includes(m.planCode ?? "") && m.trainingOnboardingStatus !== "Completed";
}
export function isRenewalTerm(m: ActiveMembership, p: PurchaseRecord) {
  if (m.status !== "Active" || m.plan !== p.plan || !m.endDate || !p.startDate) return false;
  const day = new Date(`${m.endDate}T00:00:00Z`);
  if (!Number.isFinite(day.getTime())) return false;
  day.setUTCDate(day.getUTCDate()+1);
  return day.toISOString().slice(0,10) === p.startDate;
}
