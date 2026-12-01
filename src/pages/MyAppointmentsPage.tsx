import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getCurrentMember } from "../services/memberService";
import { type AppointmentPeriod } from "../services/expertService";
import AppointmentList from "../components/appointments/AppointmentList";
export default function MyAppointmentsPage(){
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const [period,setPeriod]=useState<AppointmentPeriod>("upcoming");
  return <div className="mx-auto max-w-[1280px] space-y-5"><header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-bold text-[#12395B]">My Appointments</h1><p className="mt-1 text-slate-600">Manage your expert consultations and payment status.</p></div><Link className="rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white" to="/explore/experts">Book an Expert</Link></header><div className="flex flex-wrap rounded-xl bg-slate-100 p-1" role="group" aria-label="Appointment period">{(["upcoming","past","pending"] as const).map(p=><button key={p} type="button" aria-pressed={p===period} onClick={()=>setPeriod(p)} className={`flex-1 rounded-lg p-3 text-sm font-semibold ${p===period?"bg-white text-[#2F80ED] shadow-sm":"text-slate-600"}`}>{p==="upcoming"?"Upcoming":p==="past"?"History":"Pending payments"}</button>)}</div>{member.isError?<p role="alert">Unable to load member profile. <button onClick={()=>void member.refetch()}>Retry</button></p>:member.data?.id?<AppointmentList key={`${member.data.id}:${period}`} memberId={member.data.id} period={period}/>:<p>Loading your appointments…</p>}</div>;
}
