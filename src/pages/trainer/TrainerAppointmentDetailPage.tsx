import ConsultationDelivery from "../../components/appointments/ConsultationDelivery";
import { appointmentDateLabel,appointmentTimeLabel,appointmentTimezoneLabel } from "../../utils/appointmentFormatting";
import { useQuery } from "@tanstack/react-query";
import { Link,useParams } from "react-router-dom";
import { getTrainerAppointment } from "../../services/trainerAppointmentService";
export default function TrainerAppointmentDetailPage(){
 const {appointmentId=""}=useParams();
 const query=useQuery({queryKey:["trainer-appointment",appointmentId],queryFn:()=>getTrainerAppointment(appointmentId),enabled:!!appointmentId,staleTime:0});
 const a=query.data;
 return <div className="mx-auto max-w-2xl space-y-4"><Link to="/trainer/sessions" className="text-sm font-semibold text-[#2F80ED]">← Back to schedule</Link><h1 className="text-2xl font-bold text-[#12395B]">Expert consultation</h1>
 {query.isPending?<p>Loading appointment…</p>:query.isError||!a?<p role="alert">Appointment unavailable. Refresh or return to your schedule.</p>:<><div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"><p className="text-xs font-semibold text-emerald-700">{a.deliveryOutcome||a.status}</p><h2 className="text-lg font-bold">{a.serviceName}</h2><p>Member: {a.memberName}</p><p>{appointmentDateLabel(a.date)} · {appointmentTimeLabel(a.startTime)} – {appointmentTimeLabel(a.endTime)} · {appointmentTimezoneLabel(a.timezone)}</p><p>{a.durationMinutes} min · Online · One-on-one</p></div><ConsultationDelivery key={appointmentId} id={appointmentId} trainer/></>}</div>;
}
