import { useQuery, useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useMembershipSelection, type ActiveMembership } from "../context/MembershipContext";
import { getCurrentMember } from "../services/memberService";
import { getMyPurchases } from "../services/purchaseHistoryService";
import { getMyTrainingJourney } from "../services/trainingJourneyService";
import { getMemberCatalogue } from "../services/commerceService";
import { groupPrograms, isTrainerPending, isRenewalTerm, programDetailsPath, programSchedulePath, programPlansPath } from "../services/programGroups";

const panel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const link="text-sm font-semibold text-[#2F80ED] hover:underline";
const date=(value:string|null|undefined)=>value?new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"To be confirmed";
const plan=(m:ActiveMembership)=>m.isTrial?"Self · Free trial":m.plan??(m.pricingModel==="Society Batch"?"Society · Onsite":"Membership");
const status=(m:ActiveMembership)=>m.status==="Active"?(m.isTrial?"Trial active":"Active"):isTrainerPending(m)?"Onboarding pending":m.status==="Scheduled"?"Starting soon":m.status;

export default function MyProgramsPage(){
  const {memberships,loading,error,refresh}=useMembershipSelection();
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const id=member.data?.id;
  const ready=!!id&&!loading&&!error&&!member.isError;
  const purchases=useQuery({queryKey:["dashboard-purchases",id],queryFn:getMyPurchases,enabled:ready,refetchOnWindowFocus:true});
  const catalogue=useQuery({queryKey:["my-programs-catalogue",id],queryFn:getMemberCatalogue,enabled:ready,refetchOnWindowFocus:true});
  const self=memberships.filter(m=>m.status==="Active"&&m.planCode==="self");
  const journeys=useQueries({queries:self.map(m=>({queryKey:["my-programs-journey",id,m.enrollmentId],queryFn:()=>getMyTrainingJourney(m.enrollmentId),enabled:ready,refetchOnWindowFocus:true}))});
  const byId=new Map(self.map((m,i)=>[m.enrollmentId,journeys[i]]));
  const groups=groupPrograms(memberships,purchases.data?.purchases??[]);
  const active=groups.filter(g=>g.members.some(m=>m.status==="Active")).length;
  return <div className="mx-auto max-w-[1280px] space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold text-[#12395B]">My Programs</h1><p className="mt-1 text-sm text-slate-600">Manage your fitness and wellness programs.</p></div><Link className={link} to="/my-purchases">Purchase history →</Link></header>
    {loading||member.isPending?<p className={panel}>Loading your programs…</p>:error||member.isError?<div role="alert" className={panel}>Unable to load your programs. <button className={link} onClick={()=>{refresh();void member.refetch();}}>Retry</button></div>:<>
      <div className="grid grid-cols-3 gap-2 sm:gap-4">{[[groups.length,"My programs"],[active,"Active"],[groups.length-active,"Upcoming"]].map(([count,label])=><div key={label} className={panel}><p className="text-2xl font-bold text-[#12395B]">{count}</p><p className="text-xs text-slate-600 sm:text-sm">{label}</p></div>)}</div>
      {purchases.isPending&&<p className="text-sm text-slate-500">Checking upcoming paid terms…</p>}
      {purchases.isError&&<p role="alert" className="text-sm text-red-700">Purchase history unavailable. <button className={link} onClick={()=>void purchases.refetch()}>Retry</button></p>}
      {catalogue.isError&&<p role="alert" className="text-sm text-red-700">Renewal availability could not be checked. <button className={link} onClick={()=>void catalogue.refetch()}>Retry</button></p>}
      <div className="grid gap-4 lg:grid-cols-2">{groups.map(g=><article key={g.program} className={`${panel} flex flex-col gap-4`}>
        <h2 className="text-xl font-bold text-[#12395B]">{g.program}</h2>
        {g.members.map(m=>{const q=byId.get(m.enrollmentId);const journey=q?.data?.journey;const offering=catalogue.data?.offerings.find(o=>o.program.id===m.program&&o.plan.code===m.planCode);const upcoming=g.future.some(p=>p.plan===m.plan)||g.members.some(other=>other.enrollmentId!==m.enrollmentId&&other.plan===m.plan&&other.status==="Scheduled");return <div key={m.enrollmentId} className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-slate-700">{plan(m)}{journey?` · ${journey.levelName}`:""}</p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${m.status==="Active"?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-800"}`}>{status(m)}</span></div>
          <p className="text-sm text-slate-600">{m.status==="Active"?`Valid through ${date(m.endDate)}`:isTrainerPending(m)?"Payment confirmed. Training validity has not started.":`Training starts ${date(m.startDate)}`}</p>
          {m.status==="Scheduled"&&m.trainingOnboardingStatus==="Completed"&&<p className="text-sm text-slate-600">Onboarding completed · Valid through {date(m.endDate)}</p>}
          {journey&&<p className="text-sm text-slate-600">Cycle {journey.cycleNumber} · Week {journey.weekNumber}</p>}
          {q?.isError&&<p className="text-xs text-slate-500">Training journey unavailable. <button className={link} onClick={()=>void q.refetch()}>Retry</button></p>}
          <div className="flex flex-wrap items-center gap-4"><Link className={link} to={programDetailsPath(m.enrollmentId)}>{isTrainerPending(m)?"View onboarding":"View program"} →</Link>{!isTrainerPending(m)&&<Link className={link} to={programSchedulePath(m.program)}>Schedule →</Link>}{m.status==="Active"&&m.planCode&&!upcoming&&purchases.isSuccess&&offering?.checkoutAvailable&&(m.isTrial||offering.purchaseType==="renewal")&&<Link className={link} to={programPlansPath(m.program,m.planCode)}>{m.isTrial?"Continue after trial":"Renew membership"} →</Link>}</div>
        </div>;})}
        {g.future.map(p=><div key={p.enrollmentId} className="rounded-xl bg-emerald-50 p-3 text-sm"><p className="font-semibold text-emerald-800">{p.trialEnrollmentId?"Paid membership confirmed":g.members.some(m=>isRenewalTerm(m,p))?"Renewal confirmed":"Paid upcoming term"}</p><p className="mt-1 text-slate-700">{p.plan??"Membership"} · {date(p.startDate)} – {date(p.endDate)}</p><Link to="/my-purchases" className={`${link} mt-2 inline-block`}>Purchase details →</Link></div>)}
      </article>)}</div>
      {!groups.length&&purchases.isSuccess&&<div className={panel}>You do not have any current or upcoming programs.</div>}
      <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5"><h2 className="text-xl font-bold text-[#12395B]">Discover more programs</h2><p className="mt-2 text-sm text-slate-600">Explore additional training options for your goals.</p><Link to="/membership-plans" className="mt-4 inline-flex rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white">Explore programs</Link></section>
    </>}
  </div>;
}
