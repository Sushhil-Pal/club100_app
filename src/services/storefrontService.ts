import { apiGet } from "./api";
import type { CatalogueOffering } from "./commerceService";
import { isOnlinePlan } from "../config/onlinePlans";

export type StorefrontProgram = {
  id: string;
  name: string;
  code: string;
  category: string;
  summary: string;
  imageUrl: string | null;
  benefits: string[];
  about?: string;
  audience?: string;
  displayOrder?: number;
  offerings: (CatalogueOffering & {planDescription?: string; planBenefits?: string[]})[];
};
export type MemberStorefront = { version: number; currency: string; programs: StorefrontProgram[] };

export const storefrontDetailsPath = (id: string) => `/explore/${encodeURIComponent(id)}`;

export async function getMemberStorefront(): Promise<MemberStorefront> {
  const data = await apiGet<MemberStorefront>("/api/method/club100_core.api.program_storefront.member_storefront");
  if (!data || data.version !== 1 || data.currency !== "INR" || !Array.isArray(data.programs)) {
    throw new Error("Program storefront unavailable.");
  }
  return data;
}

export function eligibleStorefrontOffers(program: StorefrontProgram) {
  return program.offerings.flatMap(row => {
    if (!row.published || !row.checkoutAvailable || row.deliveryReady === false || !isOnlinePlan(row.plan.code)) return [];
    if (row.purchaseType === "new" ? !row.newPurchaseAvailable : row.purchaseType === "renewal" ? !row.renewalAvailable : true) return [];
    return row.offers.filter(offer => Number.isFinite(offer.monthlyEquivalent) && offer.monthlyEquivalent > 0 &&
      Number.isFinite(offer.amountPayable) && offer.amountPayable > 0 && [1, 3, 6, 12].includes(offer.durationMonths))
      .map(offer => ({row, offer}));
  }).sort((a,b) => a.offer.monthlyEquivalent - b.offer.monthlyEquivalent || a.offer.amountPayable - b.offer.amountPayable);
}
