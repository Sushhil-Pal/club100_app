import { getMemberAppointments, appointmentCheckoutPath } from "../services/expertService";
import Recommendations from "../components/recommendations/Recommendations";
import { useQuery, useQueries } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { effectiveWorkoutAccess, type WorkoutWindow } from "../services/workoutAccess";
import { Link, useLocation, useNavigate } from "react-router-dom";
import WalletSummaryCard from "../components/wallet/WalletSummaryCard";
import { useMembershipSelection, type ActiveMembership } from "../context/MembershipContext";
import { getCurrentMember, getMemberProgress, getMemberSchedule, getAssessmentContext, getFreeAssessmentContext } from "../services/memberService";
import { getSelfScheduleSettings, getVirtualWorkouts, getSelfWorkoutActivity } from "../services/selfWorkoutService";
import { getMyPurchases } from "../services/purchaseHistoryService";

import { groupPrograms, programDetailsPath, isRenewalTerm } from "../services/programGroups";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const action = "inline-flex items-center rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600";
const secondary = "text-sm font-semibold text-[#2F80ED] hover:underline";
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
function dateLabel(value: string | null | undefined) {
  if (!value) return "To be confirmed";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
}
function timeLabel(value: string | null) {
  if (!value) return "Time to be confirmed";
  const [h,m] = value.split(":").map(Number);
  return Number.isFinite(h)&&Number.isFinite(m) ? new Date(2000,0,1,h,m).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}) : value;
}
function timeKey(value: string | null) {
  if (!value) return "99:99:99";
  return value.split(":").map(v=>v.padStart(2,"0")).join(":");
}
function planLabel(m: ActiveMembership) { return m.isTrial ? "Self · Free trial" : m.plan || (m.pricingModel === "Society Batch" ? "Onsite · Society" : "Membership"); }
function trainerPending(m: ActiveMembership) { return m.status === "Scheduled" && m.trainingOnboardingStatus !== "Completed"; }

type NextItem = { id: string; enrollmentId: string; program: string; title: string; date: string; time: string | null; state: string; path: string; preview: boolean; window?: WorkoutWindow };
async function loadTraining(m: ActiveMembership, today: string, end: string): Promise<{next: NextItem[]; needsSchedule: boolean}> {
  if (m.planCode === "self") {
    if (m.status !== "Active") return {next:[],needsSchedule:false};
    const settings = await getSelfScheduleSettings(m.enrollmentId);
    if (!settings.configured) return {next:[],needsSchedule:true};
    const [result, activity] = await Promise.all([getVirtualWorkouts(m.enrollmentId,today,end),getSelfWorkoutActivity(m.enrollmentId)]);
    const completed = new Set(activity.activities.filter(a=>a.status==="Completed").map(a=>a.workoutId));
    return {needsSchedule:false,next:result.workouts.filter(w=>effectiveWorkoutAccess(w)!=="Expired"&&!completed.has(w.id)).map(w=>({
      id:w.id,enrollmentId:m.enrollmentId,program:m.program,title:w.title,date:w.scheduledDate,time:w.startTime,state:effectiveWorkoutAccess(w)==="Available"?"Available now":"Scheduled",window:w,path:`/self-workout/${encodeURIComponent(w.id)}`,preview:false,
    }))};
  }
  if (!m.cohortId || trainerPending(m)) return {next:[],needsSchedule:false};
  const result = await getMemberSchedule(m.enrollmentId);
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;
  return {needsSchedule:false,next:result.upcoming.filter(s=>s.sessionDate>=today && s.sessionDate<=end && !["Completed","Cancelled"].includes(s.status) && (s.sessionDate!==today || !s.endTime || timeKey(s.endTime)>nowTime || s.status==="Live")).map(s=>({
    id:s.id,enrollmentId:m.enrollmentId,program:m.program,title:s.sessionTitle || s.workoutFormat || s.program.name,date:s.sessionDate,time:s.startTime,state:m.status==="Scheduled"?"Training preview":s.status,path:m.status==="Scheduled"?`/schedule?program=${encodeURIComponent(m.program)}`:`/session/${encodeURIComponent(s.id)}`,preview:m.status==="Scheduled",
  }))};
}

export default function UnifiedDashboardPage() {
  const navigate=useNavigate();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return ()=>window.clearInterval(timer);},[]);
  const {hash}=useLocation();
  const {memberships,loading,error,refresh,select}=useMembershipSelection();
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const memberId=member.data?.id;
  const ready=!!memberId&&!loading&&!error;
  const active=memberships.filter(m=>m.status==="Active");
  const today=iso(new Date());
  const endDate=new Date(); endDate.setDate(endDate.getDate()+30);
  const end=iso(endDate);
  const progress=useQuery({queryKey:["dashboard-progress",memberId],queryFn:getMemberProgress,enabled:!!memberId});
  const purchases=useQuery({queryKey:["dashboard-purchases",memberId],queryFn:getMyPurchases,enabled:!!memberId,refetchOnWindowFocus:true});
  const free=useQuery({queryKey:["dashboard-free-assessment",memberId],queryFn:getFreeAssessmentContext,enabled:ready&&active.length===0});
  const training=useQueries({queries:memberships.map(m=>({queryKey:["dashboard-training",memberId,m.enrollmentId,m.status,m.trainingOnboardingStatus,m.cohortId,today],queryFn:()=>loadTraining(m,today,end),enabled:ready,refetchInterval:30_000,staleTime:0}))});
  const assessments=useQueries({queries:active.map(m=>({queryKey:["dashboard-assessment",memberId,m.enrollmentId],queryFn:()=>getAssessmentContext(m.enrollmentId),enabled:ready}))});
  function openProgram(id:string,path:string) {select(id);navigate(path);}
  const nextItems=training.flatMap(q=>q.data?.next??[]).filter(item=>!item.window||effectiveWorkoutAccess(item.window,now)!=="Expired").map(item=>item.window?{...item,state:effectiveWorkoutAccess(item.window,now)==="Available"?"Available now":"Scheduled"}:item).sort((a,b)=>`${a.date} ${timeKey(a.time)}`.localeCompare(`${b.date} ${timeKey(b.time)}`)||Number(a.preview)-Number(b.preview));
  const next=nextItems[0];
  const appointmentQuery=useQuery({queryKey:["dashboard-upcoming-appointment",memberId],queryFn:()=>getMemberAppointments("upcoming"),enabled:!!memberId,staleTime:0,refetchOnWindowFocus:true,refetchInterval:30000,retry:false});
  const nextAppointment=appointmentQuery.data?.appointments[0];
  const appointmentFirst=nextAppointment&&(!next||`${nextAppointment.date} ${timeKey(nextAppointment.startTime)}`<=`${next.date} ${timeKey(next.time)}`);
  const trainingPending=training.some(q=>q.isPending);
  const trainingError=training.some(q=>q.isError);
  const history=purchases.data?.purchases??[];
  const programs=groupPrograms(memberships,history);
  useEffect(()=>{
    if (hash==="#my-programs" && !loading && !error) document.getElementById("my-programs")?.scrollIntoView({block:"start"});
  },[hash,loading,error]);
  const pending=history.filter((p,i)=>p.status==="Registered"&&p.paymentStatus==="Pending"&&history.findIndex(other=>other.program===p.program&&other.plan===p.plan)===i);
  const current=progress.data?.fitnessScore.current;
  const change=progress.data?.fitnessScore.change;
  const firstName=member.data?.fullName?.trim().split(/\s+/)[0]||"Member";
  const freeContext=free.data;
  const assessmentTarget=active.find((_,i)=>assessments[i]?.data?.allowed);
  const failedAssessments=assessments.some(q=>q.isError);
  const anyAssessmentsPending=assessments.some(q=>q.isPending);
  const assessmentActions=active.flatMap((m,i)=>{const c=assessments[i]?.data;return c?.allowed&&["Draft","Not Started","Due"].includes(c.state??"")?[{m,c}]:[];});
  // The dashboard exposes the member's general assessment as a single action.
  // Keep the enrollment context for the existing assessment API and prefer a resumable draft.
  const dueAssessment=assessmentActions.find(x=>x.c.state==="Draft")??assessmentActions.find(x=>x.c.state==="Due")??assessmentActions[0];
  const assessmentEnrollment=dueAssessment?.m??assessmentTarget;
  const assessmentPath=dueAssessment?.c.draftAssessmentId?`/assessment/${encodeURIComponent(dueAssessment.c.draftAssessmentId)}`:"/assessment";
  const renewalActions=!purchases.isPending&&!purchases.isError?active.filter(m=>m.planCode==="self"&&!history.some(p=>p.program===m.program&&p.plan===m.plan&&(p.status==="Scheduled"&&p.paymentStatus==="Paid"||pending.some(q=>q.enrollmentId===p.enrollmentId)))&&(m.isTrial||!!m.endDate&&m.endDate<=end)):[];
  const freeAction=active.length===0&&freeContext?.allowed&&(!freeContext.latestAssessment||freeContext.state==="Draft");
  const checkingActions=trainingPending||anyAssessmentsPending||purchases.isPending||(active.length===0&&free.isPending);
  const showActions=memberships.some(trainerPending)||training.some(q=>q.data?.needsSchedule)||!!dueAssessment||!!freeAction||pending.length>0||renewalActions.length>0||checkingActions||failedAssessments||(active.length===0&&free.isError);
  const hour=new Date().getHours();
  const greeting=hour<12?"Good morning":hour<17?"Good afternoon":"Good evening";
  return <div className="mx-auto w-full max-w-[1280px] space-y-6">
    <header><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">Your fitness & wellness journey</p><h1 className="mt-2 text-3xl font-bold text-[#12395B]">{greeting}, {firstName}.</h1><p className="mt-1 text-slate-600">Your programs, workouts and progress in one place.</p></header>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel}><h2 className="text-lg font-semibold text-[#12395B]">Club100 Fitness Score</h2>{progress.isPending?<p className="mt-3 text-sm text-slate-500">Loading score…</p>:progress.isError?<p className="mt-3 text-sm text-red-700">Unable to load score. <button className="underline" onClick={()=>void progress.refetch()}>Retry</button></p>:current!=null?<><p className="mt-3 text-3xl font-bold text-slate-900">{current}<span className="text-base font-normal text-slate-500"> /100</span></p>{change!=null&&<p className={`mt-1 text-sm ${change>0?"text-emerald-700":"text-slate-600"}`}>{change>0?"+":""}{change} points since previous assessment</p>}{progress.data?.currentAssessment?.id&&<Link className={`${secondary} mt-3 inline-block`} to={`/progress/${encodeURIComponent(progress.data.currentAssessment.id)}`}>View results →</Link>}</>:<><p className="mt-3 text-sm text-slate-600">Complete your assessment to discover your Fitness Score.</p>{ready&&assessmentEnrollment?<button className={`${secondary} mt-3`} onClick={()=>openProgram(assessmentEnrollment.enrollmentId,assessmentPath)}>Open assessment →</button>:ready&&active.length===0&&<Link className={`${secondary} mt-3 inline-block`} to="/free-assessment">Explore free assessment →</Link>}</>}</section>
      <WalletSummaryCard />
      {ready&&<div className="flex flex-wrap gap-4 md:col-span-2"><Link className={secondary} to={active.length?"/assessment":"/free-assessment"}>Assessments →</Link>{active.length>0&&<Link className={secondary} to="/progress">Progress →</Link>}</div>}
    </div>
    {loading?<section className={panel}>Loading your programs…</section>:error?<section className={panel} role="alert">Unable to load your memberships. <button className={secondary} onClick={refresh}>Retry</button></section>:<>
      <section className={panel}><div className="flex items-center justify-between"><h2 className="text-xl font-bold text-[#12395B]">Up Next</h2><span className="text-xs text-slate-500">Next 31 days</span></div>
        {appointmentFirst&&nextAppointment?<div className="mt-4 rounded-xl bg-blue-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#2F80ED]">Expert consultation · Confirmed</p><h3 className="mt-2 text-xl font-bold text-slate-900">{nextAppointment.serviceName}</h3><p className="mt-2 text-sm text-slate-600">{nextAppointment.expertName} · {dateLabel(nextAppointment.date)} · {timeLabel(nextAppointment.startTime)} – {timeLabel(nextAppointment.endTime)} · IST</p><Link className={`${action} mt-4`} to={appointmentCheckoutPath(nextAppointment.appointmentId)}>View appointment</Link></div>:trainingPending||appointmentQuery.isPending?<p className="mt-4 text-sm text-slate-600">Checking your upcoming workouts, sessions and appointments…</p>:next?<div className="mt-4 rounded-xl bg-blue-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#2F80ED]">{next.program} · {next.state}</p><h3 className="mt-2 text-xl font-bold text-slate-900">{next.title}</h3><p className="mt-2 text-sm text-slate-600">{dateLabel(next.date)} · {timeLabel(next.time)}</p>{next.preview&&<p className="mt-2 text-sm text-slate-600">Training has not commenced. Preview only.</p>}<button className={`${action} mt-4`} onClick={()=>openProgram(next.enrollmentId,next.path)}>{next.preview?"Preview schedule":next.state==="Available now"?"Start workout":"View session / workout"}</button></div>:<p className="mt-4 text-sm text-slate-600">{trainingError?"Upcoming sessions could not be fully loaded.":"No upcoming training sessions are currently scheduled."}</p>}
        <Link className={`${secondary} mt-3 inline-block`} to="/my-appointments">My Appointments →</Link>
        {appointmentQuery.isError&&<p className="mt-3 text-sm text-amber-800" role="alert">Appointments could not be loaded. <button className="underline" onClick={()=>void appointmentQuery.refetch()}>Retry</button></p>}
        {trainingError&&<p className="mt-3 text-sm text-amber-800" role="alert">Some program schedules could not be loaded. {next?"The displayed session may not be your earliest.":""} <button className="underline" onClick={()=>training.forEach(q=>{if(q.isError)void q.refetch();})}>Retry</button></p>}
      </section>
      {showActions&&<section className={panel}><h2 className="text-xl font-bold text-[#12395B]">Action Required</h2><div className="mt-3 divide-y divide-slate-100">
        {memberships.filter(trainerPending).map(m=><div key={m.enrollmentId} className="py-3"><p className="font-semibold text-slate-800">{m.program} · Onboarding in progress</p><p className="text-sm text-slate-600">Our team will arrange your training. No membership days are being consumed.</p><button className={`${secondary} mt-2`} onClick={()=>openProgram(m.enrollmentId,programDetailsPath(m.enrollmentId))}>View status →</button></div>)}
        {memberships.map((m,i)=>training[i]?.data?.needsSchedule?<div key={m.enrollmentId} className="py-3"><p className="font-semibold">{m.program} · Set up weekly workouts</p><button className={`${secondary} mt-1`} onClick={()=>openProgram(m.enrollmentId,`/self-schedule/${encodeURIComponent(m.enrollmentId)}`)}>Set up schedule →</button></div>:null)}
        {dueAssessment&&<div className="py-3"><p className="font-semibold">{dueAssessment.c.state==="Draft"?"Continue your fitness assessment":dueAssessment.c.state==="Due"?"Fitness reassessment due":"Complete your fitness assessment"}</p><button className={`${secondary} mt-1`} onClick={()=>openProgram(dueAssessment.m.enrollmentId,assessmentPath)}>Open assessment →</button></div>}
        {freeAction&&freeContext&&<div className="py-3"><p className="font-semibold">{freeContext.state==="Draft"?"Continue your free assessment":"Discover your Fitness Score"}</p><Link className={`${secondary} mt-1 inline-block`} to={freeContext.draftAssessmentId?`/free-assessment/${encodeURIComponent(freeContext.draftAssessmentId)}`:"/free-assessment"}>Open free assessment →</Link></div>}
        {pending.map(p=><div key={p.enrollmentId} className="py-3"><p className="font-semibold">{p.program} · Unconfirmed purchase</p><p className="text-sm text-slate-600">Review the purchase history if you attempted payment.</p><Link className={`${secondary} mt-1 inline-block`} to="/my-purchases">View purchase history →</Link></div>)}
        {renewalActions.map(m=><div key={m.enrollmentId} className="py-3"><p className="font-semibold">{m.program} · {m.isTrial?"Continue after your trial":"Renew your membership"}</p><p className="text-sm text-slate-600">Current term ends {dateLabel(m.endDate)}.</p><Link className={`${secondary} mt-1 inline-block`} to={`/membership-plans?program=${encodeURIComponent(m.program)}`}>View membership plans →</Link></div>)}
        {checkingActions&&<p className="py-3 text-sm text-slate-500">Checking outstanding actions…</p>}
        {failedAssessments&&<p className="py-3 text-sm text-red-700">Some assessment details are unavailable. <button className="underline" onClick={()=>assessments.forEach(q=>{if(q.isError)void q.refetch();})}>Retry</button></p>}
        {active.length===0&&free.isError&&<p className="py-3 text-sm text-red-700">Free assessment status unavailable. <button className="underline" onClick={()=>void free.refetch()}>Retry</button></p>}
      </div></section>}
      <section id="my-programs" className="scroll-mt-20"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-baseline gap-2"><h2 className="text-xl font-bold text-[#12395B]">My Programs</h2><span className="text-sm text-slate-500">{programs.length} {programs.length===1?"program":"programs"}</span></div><Link to="/my-programs" className={secondary}>View all programs →</Link></div>
        <div className="grid gap-4 md:grid-cols-2">{programs.map(({program,members,future})=>{
          const primary=members[0];
          const nextTerm=future[0];
          return <article key={program} className={`${panel} flex flex-col gap-3`}>
            <div className="flex items-start justify-between gap-2"><h3 className="text-lg font-bold text-[#12395B]">{program}</h3>{primary?<span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${primary.status==="Active"?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-800"}`}>{primary.status==="Active"?(primary.isTrial?"Trial active":"Active"):trainerPending(primary)?"Onboarding":"Starting soon"}</span>:<span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">Scheduled</span>}</div>
            {primary&&<div><p className="text-sm font-medium text-slate-700">{planLabel(primary)}</p><p className="mt-1 text-sm text-slate-600">{primary.status==="Active"?`Valid through ${dateLabel(primary.endDate)}`:trainerPending(primary)?"Payment confirmed. Training validity has not started.":`Training starts ${dateLabel(primary.startDate)}`}</p>{primary.status==="Scheduled"&&!trainerPending(primary)&&<p className="mt-1 text-xs text-slate-500">Onboarding completed</p>}</div>}
            {members.slice(1).map(m=><div key={m.enrollmentId} className="border-t border-slate-100 pt-2 text-sm text-slate-600"><span className="font-medium">{planLabel(m)}</span> · {m.status==="Active"?`Active through ${dateLabel(m.endDate)}`:trainerPending(m)?"Onboarding":`Starts ${dateLabel(m.startDate)}`}</div>)}
            {future.length>0&&<div className={`${primary?"border-t border-slate-100 pt-3":""} space-y-1`}>{future.map(p=>{
              const samePlan=members.some(m=>isRenewalTerm(m,p));
              return <div key={p.enrollmentId} className="text-sm"><p className="font-semibold text-emerald-700">{p.trialEnrollmentId?"✓ Paid membership confirmed":samePlan?"✓ Renewal confirmed":"✓ Paid upcoming term"}</p><p className="text-slate-600">{p.plan||"Membership"} · {dateLabel(p.startDate)} – {dateLabel(p.endDate)}</p></div>;
            })}</div>}
            <div className="mt-auto border-t border-slate-100 pt-3">{primary?<button className={secondary} onClick={()=>openProgram(primary.enrollmentId,programDetailsPath(primary.enrollmentId))}>View program →</button>:nextTerm&&<Link className={secondary} to="/my-purchases">View purchase details →</Link>}</div>
          </article>;
        })}</div>{programs.length===0&&!purchases.isPending&&!purchases.isError&&<p className={`${panel} text-sm text-slate-600`}>You don't have a current membership. Explore programs to get started.</p>}{purchases.isPending&&<p className="mt-2 text-sm text-slate-500">Checking upcoming paid memberships…</p>}{purchases.isError&&<p className="mt-2 text-sm text-red-700">Purchase history unavailable. <button className="underline" onClick={()=>void purchases.refetch()}>Retry</button></p>}
      </section>
    </>}
    <Recommendations/>
    <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5"><h2 className="text-xl font-bold text-[#12395B]">Explore More</h2><p className="mt-2 text-sm text-slate-600">Discover fitness programs and training options that fit your goals.</p><div className="mt-4 flex flex-wrap items-center gap-4"><Link className={action} to="/explore">Explore programs</Link>{ready&&memberships.length===0&&<Link className={secondary} to="/free-trial">Check free trial eligibility →</Link>}</div></section>
  </div>;
}
