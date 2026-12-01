import { apiGet } from "./api";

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
