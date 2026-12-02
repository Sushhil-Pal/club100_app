import { appointmentCheckoutPath, getMemberAppointments, type AppointmentState } from "../services/expertService";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { effectiveWorkoutAccess } from "../services/workoutAccess";
import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMembershipSelection, type ActiveMembership } from "../context/MembershipContext";
import { getCurrentMember, getMemberSchedule, type MemberScheduleSession } from "../services/memberService";
import { getSelfScheduleSettings, getVirtualWorkouts, getSelfWorkoutActivity, type VirtualWorkout } from "../services/selfWorkoutService";

type Tab = "upcoming" | "past";
type Item = { membership: ActiveMembership; id: string; date: string; time: string | null; tab: Tab; preview: boolean; title: string; status: string; workout?: VirtualWorkout; session?: MemberScheduleSession; completed?: boolean; started?: boolean };
type Result = { items: Item[]; configured?: boolean };
const panel = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const link = "text-sm font-semibold text-[#2F80ED] hover:underline";
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
function offset(days: number) {const d = new Date(); d.setDate(d.getDate()+days); return iso(d);}
function dateLabel(value: string) {return new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"short",year:"numeric"});}
function timeLabel(value: string|null) {if(!value)return "Time to be confirmed";const [h,m]=value.split(":").map(Number);return Number.isFinite(h)&&Number.isFinite(m)?new Date(2000,0,1,h,m).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):value;}
function timeKey(value:string|null) {return value?value.split(":").map(v=>v.padStart(2,"0")).join(":"):"99:99:99";}
const planLabel=(m:ActiveMembership)=>m.isTrial?"Self · Free trial":m.plan??(m.pricingModel==="Society Batch"?"Society":"Membership");
const pending=(m:ActiveMembership)=>m.status==="Scheduled"&&(m.trainingOnboardingStatus!=="Completed"||!m.cohortId);
export async function loadSchedule(m:ActiveMembership,from:string,to:string):Promise<Result> {
  if(m.planCode==="self") {
    if(m.status!=="Active") return {items:[]};
    const settings=await getSelfScheduleSettings(m.enrollmentId);
    if(!settings.configured)return {items:[],configured:false};
    const [workouts,activity]=await Promise.all([getVirtualWorkouts(m.enrollmentId,from,to),getSelfWorkoutActivity(m.enrollmentId)]);
    const byId=new Map(activity.activities.map(a=>[a.workoutId,a.status]));
    return {configured:true,items:workouts.workouts.map(w=>{const state=byId.get(w.id);const completed=state==="Completed";return classifyWorkout({membership:m,id:w.id,date:w.scheduledDate,time:w.startTime,tab:"upcoming",preview:false,title:w.title,status:"Scheduled",workout:w,completed,started:state==="Started"});})};
  }
  if(!m.cohortId||pending(m)||!["Active","Scheduled"].includes(m.status))return {items:[]};
  const result=await getMemberSchedule(m.enrollmentId);
  const preview=m.status!=="Active";
  const items:Item[]=[];
  for(const tab of ["upcoming","past"] as const){
    if(preview&&tab==="past")continue;
    for(const s of result[tab])items.push({membership:m,id:s.id,date:s.sessionDate,time:s.startTime,tab,preview,title:s.sessionTitle||s.workout?.title||s.workoutFormat||s.program.name,status:preview?"Training preview":s.status,session:s});
  }
  return {items};
}
// Re-evaluate cached workout metadata at render time as access windows elapse.
function classifyWorkout(item: Item, now=Date.now()): Item {
  if (!item.workout) return item;
  const accessState=effectiveWorkoutAccess(item.workout,now);
  const past=item.completed||accessState==="Expired";
  return {...item,workout:{...item.workout,accessState},tab:past?"past":"upcoming",status:item.completed?"Completed":accessState==="Expired"?(item.started?"Access ended":"Missed"):accessState==="Available"?(item.started?"Started":"Available now"):"Scheduled"};
}
// Prefer an active entitlement over a preview if the same cohort session is returned twice.
export function combineSchedule(items:Item[],tab:Tab,program:string):Item[] {
  const unique=new Map<string,Item>();
  for(const item of items){
    if(item.tab!==tab||(program&&item.membership.program!==program))continue;
    const key=item.workout?`self:${item.membership.enrollmentId}:${item.id}`:`session:${item.id}`;
    const old=unique.get(key);if(!old||(old.preview&&!item.preview))unique.set(key,item);
  }
  return [...unique.values()].sort((a,b)=>{const date=a.date.localeCompare(b.date);if(date)return tab==="past"?-date:date;const time=timeKey(a.time).localeCompare(timeKey(b.time));return (tab==="past"?-time:time)||a.id.localeCompare(b.id);});
}
export default function SchedulePage(){
  const {memberships,loading,error,refresh,select}=useMembershipSelection();
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const memberId=member.data?.id;
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const [tab,setTab]=useState<Tab>("upcoming");
  const [activity,setActivity]=useState<"all"|"training"|"consultations">("all");
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return ()=>window.clearInterval(timer);},[]);
  const programs=[...new Set(memberships.map(m=>m.program))].sort();
  const requested=params.get("program")??"";
  const program=programs.includes(requested)?requested:"";
  const from=offset(-14),to=offset(16);
  const ready=!!memberId&&!loading&&!error&&!member.isError;
  const queries=useQueries({queries:memberships.map(m=>({queryKey:["combined-schedule",memberId,m.enrollmentId,m.status,m.cohortId,m.trainingOnboardingStatus,m.startDate,m.endDate,from,to],queryFn:()=>loadSchedule(m,from,to),enabled:ready,refetchInterval:30_000,staleTime:0}))});
  const visible=memberships.map((m,i)=>({m,q:queries[i]})).filter(({m})=>!program||m.program===program);
  const items=visible.flatMap(({q})=>q.isSuccess?q.data.items:[]).map(item=>classifyWorkout(item,now));
  const upcoming=combineSchedule(items,"upcoming",program),past=combineSchedule(items,"past",program);
  const sessions=tab==="upcoming"?upcoming:past;
  const appointments=useInfiniteQuery({queryKey:["member-appointments",memberId,tab],queryFn:({pageParam})=>getMemberAppointments(tab,pageParam),initialPageParam:0,getNextPageParam:last=>last.nextOffset??undefined,enabled:!!memberId&&activity!=="training",staleTime:0,refetchInterval:30000,retry:false});
  type Row = {kind:"training";item:Item;date:string;time:string|null;key:string}|{kind:"consultation";appointment:AppointmentState;date:string;time:string;key:string};
  const uniqueAppointments=new Map<string,AppointmentState>();
  for(const page of appointments.data?.pages??[])for(const a of page.appointments)if(a.status==="Confirmed")uniqueAppointments.set(a.appointmentId,a);
  const rows:Row[]=[...(activity!=="consultations"?sessions.map(item=>({kind:"training" as const,item,date:item.date,time:item.time,key:`training:${item.membership.enrollmentId}:${item.id}`})):[]),...(activity!=="training"?[...uniqueAppointments.values()].map(appointment=>({kind:"consultation" as const,appointment,date:appointment.date,time:appointment.startTime,key:`appointment:${appointment.appointmentId}`})):[])];
  rows.sort((a,b)=>{const direction=tab==="past"?-1:1;return direction*(a.date.localeCompare(b.date)||timeKey(a.time).localeCompare(timeKey(b.time)))||a.key.localeCompare(b.key);});
  const groups=new Map<string,Row[]>();for(const row of rows){const group=groups.get(row.date)??[];group.push(row);groups.set(row.date,group);}
  const next=upcoming.find(item=>!item.preview&&!item.completed&&!["Cancelled","Completed","Missed","Access ended"].includes(item.status));
  const waiting=visible.some(({q})=>q.isPending);
  const failed=visible.filter(({q})=>q.isError);
  const selfSettings=visible.filter(({m,q})=>m.status==="Active"&&m.planCode==="self"&&q.isSuccess);
  function open(m:ActiveMembership,path:string){if(m.status!=="Active"||!ready)return;select(m.enrollmentId);navigate(path);}
  return <div className="mx-auto w-full max-w-[1280px] space-y-5">
    <header><h1 className="text-3xl font-bold text-[#12395B]">My Schedule</h1><p className="mt-1 text-slate-600">All your training sessions, workouts and expert appointments in one place.</p></header>
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Activity type">{([['all','All activities'],['training','Training'],['consultations','Consultations']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={activity===value} onClick={()=>setActivity(value)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${activity===value?"bg-white text-[#2F80ED] shadow-sm":"text-slate-600"}`}>{label}</button>)}</div><Link className={link} to="/my-appointments">My Appointments →</Link></div>
    <div className="flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Schedule period">{(["upcoming","past"] as const).map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>setTab(t)} className={`flex-1 rounded-lg p-3 text-sm font-semibold ${tab===t?"bg-white text-[#2F80ED] shadow-sm":"text-slate-500"}`}>{t==="upcoming"?"Upcoming":"Past"}</button>)}</div>
    {activity!=="consultations"&&<>{loading||member.isPending?<p className={panel}>Loading your programs…</p>:error||member.isError?<div className={panel} role="alert">Unable to load your memberships. <button className={link} onClick={()=>{refresh();void member.refetch();}}>Retry</button></div>:!memberships.length?<div className={panel}><p>No current training programs.</p><button className={`${link} mt-3`} onClick={()=>navigate("/explore")}>Explore programs →</button></div>:<>
      <div className="flex flex-wrap items-center gap-3"><label htmlFor="schedule-program" className="text-sm font-semibold text-slate-700">Training program</label><select id="schedule-program" value={program} onChange={e=>{const p=new URLSearchParams(params);if(e.target.value)p.set("program",e.target.value);else p.delete("program");setParams(p,{replace:true});}} className="min-w-48 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"><option value="">All Programs</option>{programs.map(p=><option key={p}>{p}</option>)}</select></div>
      {tab==="upcoming"&&selfSettings.length>0&&<section className={`${panel} space-y-2`}><h2 className="font-bold text-[#12395B]">My Workout Schedules</h2><div className="divide-y divide-slate-100">{selfSettings.map(({m,q})=><div key={m.enrollmentId} className="flex flex-wrap items-center justify-between gap-2 py-2"><div><p className="text-sm font-semibold">{m.program}</p>{!q.data?.configured&&<p className="text-xs text-amber-800">Not configured</p>}</div><button className={link} onClick={()=>open(m,`/self-schedule/${encodeURIComponent(m.enrollmentId)}`)}>{q.data?.configured?"Manage":"Set up"} →</button></div>)}</div></section>}
      {tab==="upcoming"&&visible.filter(({m})=>pending(m)).map(({m})=><div key={m.enrollmentId} className={panel}><p className="font-semibold">{m.program} · Onboarding pending</p><p className="mt-1 text-sm text-slate-600">Your sessions will appear once training is arranged.</p></div>)}
      {waiting&&<p className="text-sm text-slate-600">Loading program schedules…</p>}
      {failed.length>0&&<div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Some schedules could not be loaded: {failed.map(({m})=>m.program).join(", ")}. <button className="font-semibold underline" onClick={()=>failed.forEach(({q})=>void q.refetch())}>Retry</button></div>}
    </>}</>}
    {activity!=="training"&&appointments.isPending&&memberId&&<p className="text-sm text-slate-600" role="status">Loading consultations…</p>}
    {activity!=="training"&&(appointments.isError||member.isError)&&<p role="alert" className="text-sm text-amber-900">Unable to refresh consultations. <button className={link} onClick={()=>{if(member.isError)void member.refetch();else void appointments.refetch();}}>Retry</button></p>}
    {!rows.length&&(activity==="consultations"||(!loading&&!waiting&&!error&&!failed.length&&!member.isError))&&(activity==="training"||(!appointments.isPending&&!appointments.isError))&&<p className={panel}>No {tab==="upcoming"?"upcoming":"past"} activities for this selection.</p>}
      {Array.from(groups,([date,rows])=><section key={date} className="space-y-3"><h2 className="text-sm font-semibold text-slate-600">{dateLabel(date)}</h2>{rows.map(row=>{if(row.kind==="consultation"){const a=row.appointment;return <article key={row.key} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 space-y-1"><p className="text-xs font-bold uppercase tracking-wide text-[#2F80ED]">Expert consultation</p><h3 className="text-lg font-bold text-[#12395B]">{a.serviceName}</h3><p className="text-sm text-slate-600">{timeLabel(a.startTime)} – {timeLabel(a.endTime)} · {a.durationMinutes} min · {(["Asia/Kolkata","Asia/Calcutta"].includes(a.timezone)?"IST":a.timezone)}</p><p className="text-sm text-slate-600">{a.expertName} · Online</p></div><div className="flex flex-col items-start gap-2 sm:items-end"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${a.deliveryOutcome==="Member No-show"?"bg-amber-50 text-amber-900":"bg-emerald-50 text-emerald-800"}`}>{a.deliveryOutcome||"Scheduled"}</span><Link className="rounded-xl border border-[#2F80ED] px-4 py-2 text-sm font-semibold text-[#2F80ED]" to={appointmentCheckoutPath(a.appointmentId)}>View appointment</Link></div></div></article>;}const item=row.item;const m=item.membership,w=item.workout,s=item.session;const available=!item.preview&&w?.accessState==="Available"&&!item.completed;return <article key={row.key} className={panel}><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-1"><p className="text-xs font-bold uppercase tracking-wide text-[#2F80ED]">{m.program} · {planLabel(m)}</p><h3 className="text-lg font-bold text-[#12395B]">{item.title}</h3><p className="text-sm text-slate-600">{timeLabel(item.time)}{w?` · ${w.durationMinutes} min`:s?.endTime?` – ${timeLabel(s.endTime)}`:""} · {w?"Self-Guided":s?.deliveryMode}</p>{s?.trainer&&<p className="text-sm text-slate-600">{s.trainer.name}{s.cohort?` · ${s.cohort.name}`:""}</p>}{!item.preview&&s?.attendance&&<p className="text-sm text-slate-600">Attendance: {s.attendance.status}{s.attendance.minutesAttended!=null?` · ${s.attendance.minutesAttended} min`:""}{s.attendance.notes?` · ${s.attendance.notes}`:""}</p>}{item.preview?<p className="text-sm text-amber-800">Preview only — training has not commenced.</p>:w&&!item.completed&&<p className="text-xs text-slate-500">{w.accessState==="Available"?`Video available until ${timeLabel(w.availableUntil.split("T")[1]??null)}`:w.accessState==="Locked"?`Video available at ${timeLabel(w.availableFrom.split("T")[1]??null)}`:"Video access has ended"}</p>}</div><div className="flex shrink-0 flex-col items-start gap-2 sm:items-end"><div className="flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.preview?"bg-amber-50 text-amber-800":available||item.status==="Live"?"bg-green-50 text-green-700":"bg-slate-100 text-slate-700"}`}>{item.status}</span>{tab==="upcoming"&&item===next&&activity==="training"&&<span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">Up next</span>}</div>{!item.preview&&<button className={`rounded-xl px-4 py-2 text-sm font-semibold ${available?"bg-[#2F80ED] text-white":"border border-[#2F80ED] text-[#2F80ED]"}`} onClick={()=>open(m,`/${w?"self-workout":"session"}/${encodeURIComponent(item.id)}`)}>{item.completed?"View completed":available?"Start workout":tab==="past"?"View details":w?"View workout":"View session"}</button>}</div></div></article>;})}</section>)}
    {activity!=="training"&&appointments.hasNextPage&&<button className={link} disabled={appointments.isFetchingNextPage} onClick={()=>void appointments.fetchNextPage()}>{appointments.isFetchingNextPage?"Loading…":"Load more consultations"}</button>}
    {activity!=="training"&&appointments.hasNextPage&&<p className="text-xs text-slate-500">More consultations are available; ordering includes loaded records only.</p>}
    {activity!=="consultations"&&<p className="text-xs text-slate-500">Self workouts: {dateLabel(from)} – {dateLabel(to)}. Trainer-led sessions follow the published cohort schedule for your current memberships.</p>}
  </div>;
}
