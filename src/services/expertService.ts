import { apiGet, apiPost } from "./api";

export type Expert = { id: string; name: string; imageUrl: string | null };
export type ExpertService = {
  id: string; name: string; code: string; category: string;
  description: string | null; imageUrl: string | null;
  durationMinutes: number; price: string; experts: Expert[];
};
export type ExpertCatalogue = {
  version: number; currency: string; bookingEnabled: boolean; services: ExpertService[];
};
export async function getExpertCatalogue(): Promise<ExpertCatalogue> {
  const data = await apiGet<ExpertCatalogue>("/api/method/club100_core.api.expert_services.member_services");
  if (!data || data.version !== 1 || data.currency !== "INR" || !Array.isArray(data.services)) {
    throw new Error("Expert services are currently unavailable.");
  }
  return data;
}
export const expertDetailsPath = (id: string) => `/explore/experts/${encodeURIComponent(id)}`;

export type ExpertSlot = { expertId: string; expertName: string; startTime: string; endTime: string };
export type ExpertSlots = { version: number; date: string; timezone: string; bookingEnabled: boolean; slots: ExpertSlot[] };
export async function getExpertSlots(service: string, date: string, trainer: string): Promise<ExpertSlots> {
  const params = new URLSearchParams({service, date, trainer});
  const data = await apiGet<ExpertSlots>("/api/method/club100_core.api.expert_services.member_slots?" + params.toString());
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  if (!data || data.version !== 1 || data.date !== date || typeof data.timezone !== "string" || !Array.isArray(data.slots) || data.slots.some(s => s.expertId !== trainer || !clock.test(s.startTime) || !clock.test(s.endTime) || s.startTime >= s.endTime)) throw new Error("Invalid appointment availability response.");
  return data;
}

export type ExpertAvailabilityDay = { date: string; slotCount: number; firstStartTime: string | null };
export type ExpertAvailabilitySummary = { version: number; service: string; expertId: string; fromDate: string; toDate: string; timezone: string; bookingEnabled: boolean; days: ExpertAvailabilityDay[] };
export async function getExpertAvailability(service: string, trainer: string, from: string, to: string): Promise<ExpertAvailabilitySummary> {
  const params = new URLSearchParams({service, trainer, from_date: from, to_date: to});
  const data = await apiGet<ExpertAvailabilitySummary>("/api/method/club100_core.api.expert_services.member_availability?" + params.toString());
  const count = Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  if (!data || data.version !== 1 || data.service !== service || data.expertId !== trainer || data.fromDate !== from || data.toDate !== to || typeof data.timezone !== "string" || !Array.isArray(data.days) || data.days.length !== count || data.days.some((d,i) => d.date !== new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10) || !Number.isInteger(d.slotCount) || d.slotCount < 0 || (d.slotCount ? typeof d.firstStartTime !== "string" || !clock.test(d.firstStartTime) : d.firstStartTime !== null))) throw new Error("Invalid appointment calendar response.");
  return data;
}


export type AppointmentState = {
  appointmentId: string; status: string; deliveryOutcome?: string | null; holdExpired: boolean; expiresAt: string;
  remainingSeconds: number; service: string; serviceName: string; expertId: string; expertName: string;
  date: string; startTime: string; endTime: string; durationMinutes: number; amountPayable: string;
  currency: string; timezone: string; walletApplied: string; gatewayDue: string;
  paymentEnabled: boolean; success: boolean; manualReview: boolean; doNotRetryPayment: boolean;
  paymentId: string | null; invoice: string | null; paymentEntry: string | null; walletJournalEntry: string | null;
};
export type AppointmentQuote = {
  appointmentId: string; amountPayable: string; backedWalletBalance: string; walletApplied: string;
  gatewayDue: string; gstPercent: string; netAmount: string; taxAmount: string; currency: string;
  paymentEnabled: boolean; quoteOnly: boolean; expiresAt: string;
};
const appointmentApi = "/api/method/club100_core.api.";
export const appointmentCheckoutPath = (id: string) => `/explore/experts/checkout/${encodeURIComponent(id)}`;
export async function getMemberAppointment(id?: string): Promise<AppointmentState | null> {
  const data = await apiGet<AppointmentState | null>(appointmentApi + "appointment_holds.member_appointment" + (id ? "?" + new URLSearchParams({appointment_id:id}) : ""));
  if (data === null && !id) return null;
  if (!data || !data.appointmentId || (id && data.appointmentId !== id) || data.currency !== "INR" || !Number.isFinite(data.remainingSeconds)) throw new Error("Unable to retrieve appointment state.");
  return data;
}
export async function reserveAppointment(service: ExpertService, date: string, slot: ExpertSlot) {
  const data = await apiPost<{id:string;status:string}>(appointmentApi + "appointment_holds.reserve_slot", {service:service.id, trainer:slot.expertId, date, start_time:slot.startTime, expected_price:service.price});
  if (!data?.id || data.status !== "Held") throw new Error("Appointment could not be reserved. Check existing bookings before retrying.");
  return data;
}
export async function releaseAppointment(id: string) {
  const data = await apiPost<{id:string;status:string}>(appointmentApi + "appointment_holds.release_slot", {appointment_id:id});
  if (data?.id !== id || data.status !== "Released") throw new Error("Appointment release could not be confirmed.");
  return data;
}
export async function getAppointmentQuote(id: string, wallet: string): Promise<AppointmentQuote> {
  const data = await apiGet<AppointmentQuote>(appointmentApi + "appointment_checkout.checkout_quote?" + new URLSearchParams({appointment_id:id,wallet_requested:wallet}));
  if (!data || data.appointmentId !== id || data.currency !== "INR" || !data.quoteOnly || [data.amountPayable,data.backedWalletBalance,data.walletApplied,data.gatewayDue,data.netAmount,data.taxAmount,data.gstPercent].some(v=>typeof v!=="string" || !/^\d+(?:\.\d+)?$/.test(v) || !Number.isFinite(Number(v)))) throw new Error("Invalid appointment quote.");
  return data;
}

export type AppointmentPayment = Pick<AppointmentState,"appointmentId"|"status"|"holdExpired"|"walletApplied"|"gatewayDue"|"paymentId"|"success"|"manualReview"|"doNotRetryPayment"|"paymentEnabled"> & {
  checkoutReady?: boolean; orderId?: string; keyId?: string; amountPaise?: number; currency?: string; message?: string;
};
export type AppointmentGatewayResponse = {razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string};
export async function createAppointmentPayment(id:string,wallet:string) {
  return apiPost<AppointmentPayment>(appointmentApi+"appointment_payments.create_checkout",{appointment_id:id,wallet_requested:wallet});
}
export async function verifyAppointmentPayment(id:string,response:AppointmentGatewayResponse) {
  return apiPost<AppointmentPayment>(appointmentApi+"appointment_payments.verify_checkout",{appointment_id:id,razorpay_order_id:response.razorpay_order_id,razorpay_payment_id:response.razorpay_payment_id,razorpay_signature:response.razorpay_signature});
}

export type AppointmentPeriod = "upcoming" | "past" | "pending";
export type AppointmentList = {version: number; appointments: AppointmentState[]; nextOffset: number | null};
export async function getMemberAppointments(period: AppointmentPeriod, offset=0): Promise<AppointmentList> {
  const data = await apiGet<AppointmentList>(appointmentApi+"appointment_holds.member_appointments?"+new URLSearchParams({period,offset:String(offset)}));
  if (!data || data.version!==1 || !Array.isArray(data.appointments) || data.appointments.some(a=>!a.appointmentId || a.currency!=="INR" || !a.date || !a.startTime || !a.endTime) || (data.nextOffset!==null && (!Number.isInteger(data.nextOffset) || data.nextOffset<=offset))) throw new Error("Unable to retrieve appointments.");
  return data;
}
