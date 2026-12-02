import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { appointmentCheckoutPath, getMemberAppointments, type AppointmentPeriod, type AppointmentState } from "../../services/expertService";
const panel="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const link="text-sm font-semibold text-[#2F80ED] hover:underline";
function dateLabel(value:string) {return new Date(value+"T00:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});}
function timeLabel(value:string) {const [h,m]=value.split(":").map(Number);return new Date(2000,0,1,h,m).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});}
function money(value:string) {return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(value));}
export function AppointmentCard({appointment:a}:{appointment:AppointmentState}) {
  const outcome=a.status==="Confirmed"?(a.deliveryOutcome||"Scheduled"):a.status;
  const pending=["Ordering","Payment Pending","Review","Refund Pending"].includes(a.status);
  return <article className={`${panel} space-y-2`}><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wide text-[#2F80ED]">Expert consultation</p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${outcome==="Member No-show"?"bg-amber-50 text-amber-900":a.status==="Confirmed"?"bg-emerald-50 text-emerald-800":pending?"bg-amber-50 text-amber-900":"bg-slate-100 text-slate-700"}`}>{a.status==="Review"?"Payment under review":outcome}</span></div><h3 className="text-lg font-bold text-[#12395B]">{a.serviceName}</h3><p className="text-sm text-slate-600">{a.expertName} · {a.durationMinutes} min · Online</p><p className="text-sm text-slate-600">{dateLabel(a.date)} · {timeLabel(a.startTime)} – {timeLabel(a.endTime)} · {(["Asia/Kolkata","Asia/Calcutta"].includes(a.timezone)?"IST":a.timezone)}</p><p className="text-sm font-semibold">{money(a.amountPayable)}</p>{a.status==="Review"&&<p className="text-sm text-amber-900">Do not pay again. Your payment requires reconciliation.</p>}<Link className={link} to={appointmentCheckoutPath(a.appointmentId)}>{a.status==="Held"?"Continue checkout":a.status==="Refund Pending"?"View refund status":pending?"View payment status":"View appointment"} →</Link></article>;
}
export default function AppointmentList({memberId,period,compact=false}:{memberId:string;period:AppointmentPeriod;compact?:boolean}) {
  const q=useInfiniteQuery({queryKey:["member-appointments",memberId,period],queryFn:({pageParam})=>getMemberAppointments(period,pageParam),initialPageParam:0,getNextPageParam:last=>last.nextOffset??undefined,staleTime:0,refetchOnWindowFocus:true,refetchInterval:30000,retry:false});
  const unique=new Map<string,AppointmentState>();for(const page of q.data?.pages??[])for(const a of page.appointments)unique.set(a.appointmentId,a);
  const rows=[...unique.values()].filter(a=>!compact||a.status==="Confirmed");
  if(q.isPending)return <p className="text-sm text-slate-600" role="status">Loading appointments…</p>;
  if(q.isError&&!q.data)return <p className="text-sm text-red-700" role="alert">Unable to load appointments. <button className={link} onClick={()=>void q.refetch()}>Retry</button></p>;
  return <div className="space-y-3">{!rows.length&&<p className="text-sm text-slate-600">No {period==="pending"?"pending":period==="past"?"previous":"upcoming"} appointments.</p>}{rows.map(a=><AppointmentCard key={a.appointmentId} appointment={a}/>)}{q.isError&&<p role="alert" className="text-sm text-amber-900">Appointment list could not be refreshed. <button className={link} onClick={()=>void q.refetch()}>Retry</button></p>}{q.hasNextPage&&<button className={link} disabled={q.isFetchingNextPage} onClick={()=>void q.fetchNextPage()}>{q.isFetchingNextPage?"Loading…":"Load more appointments"}</button>}</div>;
}
