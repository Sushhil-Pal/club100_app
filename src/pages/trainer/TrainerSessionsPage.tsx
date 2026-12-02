import { appointmentDateLabel,appointmentTimeLabel } from "../../utils/appointmentFormatting";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery,useQuery } from "@tanstack/react-query";
import { getTrainerSessions } from "../../services/trainerService";
import { getTrainerAppointments } from "../../services/trainerAppointmentService";
export default function TrainerSessionsPage(){
 const navigate=useNavigate();
 const [activity,setActivity]=useState("all");
 const [period,setPeriod]=useState<"upcoming"|"past">("upcoming");
 const sessions=useQuery({queryKey:["trainer-sessions",""],queryFn:()=>getTrainerSessions(),enabled:activity!=="consultations"});
 const appointments=useInfiniteQuery({queryKey:["trainer-appointments",period],queryFn:({pageParam})=>getTrainerAppointments(period,pageParam),initialPageParam:0,getNextPageParam:p=>p.nextOffset??undefined});
 const today=appointments.data?.pages[0];
 const training=(sessions.data??[]).filter(s=>{if(!today)return false;const ended=s.sessionDate<today.date||(s.sessionDate===today.date&&!!s.endTime&&s.endTime<=today.time);const past=ended||["Completed","Cancelled"].includes(s.status);return period==="past"?past:!past;});
 const items=[...(activity!=="consultations"?training.map(s=>({key:"s:"+s.id,date:s.sessionDate,time:s.startTime??"",end:s.endTime??"",title:s.sessionTitle||s.program.name,subtitle:s.cohort.name+" · "+s.deliveryMode,status:s.status,type:"TRAINING",url:"/trainer/session/"+s.id})):[]),...(activity!=="training"?(appointments.data?.pages.flatMap(p=>p.appointments)??[]).map(a=>({key:"a:"+a.id,date:a.date,time:a.startTime,end:a.endTime,title:a.serviceName,subtitle:"Member: "+a.memberName+" · "+a.durationMinutes+" min · Online",status:a.deliveryOutcome||"Scheduled",type:"EXPERT CONSULTATION",url:"/trainer/appointment/"+a.id})):[])].sort((a,b)=>(period==="past"?-1:1)*(a.date+" "+a.time).localeCompare(b.date+" "+b.time));
 const loading=appointments.isPending||(activity!=="consultations"&&sessions.isPending);
 const error=appointments.isError||(activity!=="consultations"&&sessions.isError);
 return <div className="space-y-4"><div><h1 className="text-2xl font-bold text-[#12395B]">My Schedule</h1><p className="text-sm text-slate-500">Manage your training sessions and expert consultations.</p></div>
 <div className="flex flex-wrap gap-2">{[["all","All activities"],["training","Training"],["consultations","Consultations"]].map(([v,l])=><button key={v} onClick={()=>setActivity(v)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${activity===v?"bg-[#12395B] text-white":"bg-slate-100 text-slate-600"}`}>{l}</button>)}</div>
 <div className="flex rounded-xl bg-slate-100 p-1">{(["upcoming","past"] as const).map(v=><button key={v} onClick={()=>setPeriod(v)} className={`flex-1 rounded-lg p-2 text-sm font-semibold capitalize ${period===v?"bg-white text-[#2F80ED] shadow-sm":"text-slate-600"}`}>{v}</button>)}</div>
 {loading&&<p>Loading schedule…</p>}{error&&<div role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">Some schedule information could not be loaded. <button onClick={()=>{void appointments.refetch();if(activity!=="consultations")void sessions.refetch();}} className="underline">Retry</button></div>}
 {!loading&&!error&&!items.length&&<p className="rounded-xl bg-white p-5">No activities found.</p>}
 {items.map((a,i)=><div key={a.key}>{(i===0||items[i-1].date!==a.date)&&<h2 className="mb-2 text-sm font-semibold text-slate-600">{appointmentDateLabel(a.date)}</h2>}<button onClick={()=>navigate(a.url)} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-[#2F80ED]"><div className="flex justify-between gap-2"><span className="text-xs font-semibold text-[#2F80ED]">{a.type}</span><span className="text-xs font-semibold text-slate-600">{a.status}</span></div><p className="font-bold text-[#12395B]">{a.title}</p><p className="text-sm text-slate-600">{appointmentTimeLabel(a.time)}{a.end?" – "+appointmentTimeLabel(a.end):""}</p><p className="text-sm text-slate-500">{a.subtitle}</p><p className="mt-2 text-sm font-semibold text-[#2F80ED]">{a.type==="TRAINING"?"View session":"View appointment"} →</p></button></div>)}
 {activity!=="training"&&appointments.hasNextPage&&<button disabled={appointments.isFetchingNextPage} onClick={()=>void appointments.fetchNextPage()} className="rounded-xl border p-2 text-sm">Load more consultations</button>}</div>;
}
