import { apiGet } from "./api";
export type TrainerAppointment = {id:string;serviceName:string;memberName:string;date:string;startTime:string;endTime:string;durationMinutes:number;status:string;deliveryOutcome?:string;timezone:string};
export type TrainerAppointmentPage = {date:string;time:string;appointments:TrainerAppointment[];nextOffset:number|null};
const base="/api/method/club100_core.api.trainer_appointments.";
export function getTrainerAppointments(period:"upcoming"|"past"="upcoming",offset=0){
 return apiGet<TrainerAppointmentPage>(base+"appointments?"+new URLSearchParams({period,offset:String(offset)}));
}
export function getTrainerAppointment(id:string){return apiGet<TrainerAppointment>(base+"appointment?"+new URLSearchParams({appointment_id:id}));}
