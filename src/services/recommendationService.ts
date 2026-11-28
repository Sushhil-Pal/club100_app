import { apiGet } from "./api";
import type { StorefrontProgram } from "./storefrontService";
export type Recommendation = { programId: string; sources: ("related" | "personalized")[]; reasons: string[]; program: StorefrontProgram };
export async function getRecommendations(programId?: string): Promise<Recommendation[]> {
  const path = "/api/method/club100_core.api.program_recommendations.member_recommendations" + (programId ? `?program_id=${encodeURIComponent(programId)}` : "");
  const data = await apiGet<{version:number;recommendations:Recommendation[]}>(path);
  if (!data || data.version !== 2 || !Array.isArray(data.recommendations)) throw new Error("Recommendations unavailable");
  return data.recommendations;
}
