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
