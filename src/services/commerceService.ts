import type { OnlinePlanCode } from "../config/onlinePlans";
import { apiGet } from "./api";

export type MembershipOffer = {
  durationMonths: number;
  monthlyEquivalent: number;
  amountPayable: number;
};
export type CatalogueOffering = {
  program: { id: string; name: string; code: string };
  plan: { id: string; name: string; code: string };
  published: boolean;
  deliveryReady: boolean | null;
  newPurchaseAvailable: boolean;
  renewalAvailable: boolean;
  purchaseType: "new" | "renewal";
  checkoutAvailable: boolean;
  offers: MembershipOffer[];
};
export type MemberCatalogue = {
  version: number; channel: "app"; currency: string; offerings: CatalogueOffering[];
};
export async function getMemberCatalogue(): Promise<MemberCatalogue> {
  const data = await apiGet<MemberCatalogue>(
    "/api/method/club100_core.api.program_catalogue.member_catalogue"
  );
  if (data.version !== 1 || data.channel !== "app" || data.currency !== "INR" || !Array.isArray(data.offerings)) {
    throw new Error("Membership catalogue is unavailable.");
  }
  return data;
}

import { apiPost } from "./api";
export type CheckoutQuote = {planCode?:OnlinePlanCode;program:string;durationMonths:number;monthlyEquivalent:number;amountPayable:number;currency:string;paidStartDate:string|null;paidEndDate:string|null;purchaseType:"new"|"renewal";currentMembershipEndDate:string|null;validityStartsAfterOnboarding:boolean;quotationConfirmation:string;trialEnrollmentId:string|null;wallet?:{enabled:boolean;available:string}};
export type MemberOrder = {success:boolean;enrollment:string;key_id?:string;mode?:string;order_id?:string;amount?:number;currency?:string;paidStartDate:string;durationMonths:number;program:string;wallet_only?:boolean;wallet_applied?:string;gateway_due?:string;status?:string};
export type PaymentConfirmation = {success:boolean;enrollment:string;status:string;payment_status:string;manual_review?:boolean;message?:string};
const base = "/api/method/club100_core.api.commerce_checkout.";
export function getCheckoutQuote(program:string,durationMonths:number,planKey:OnlinePlanCode="self"){return apiGet<CheckoutQuote>(`${base}checkout_quote?program=${encodeURIComponent(program)}&duration_months=${durationMonths}&plan_key=${encodeURIComponent(planKey)}`);}
export function createMemberCheckout(program:string,durationMonths:number,walletAmount=0,planKey:OnlinePlanCode="self",quotationConfirmation?:string){return apiPost<MemberOrder>(`${base}create_member_checkout`,{program,duration_months:durationMonths,wallet_amount:walletAmount.toFixed(2),plan_key:planKey,quotation_confirmation:quotationConfirmation});}
export function verifyMemberCheckout(enrollment:string,response:{razorpay_payment_id:string;razorpay_order_id:string;razorpay_signature:string}){return apiPost<PaymentConfirmation>(`${base}verify_member_checkout`,{enrollment_id:enrollment,...response});}

export type CheckoutState = {state:"none"|"pending"|"paid"|"review"|"expired";enrollment?:string;status?:string;paymentStatus?:string;durationMonths?:number;amountPayable?:number;paidStartDate?:string};
export function getMemberCheckoutState(program:string,planKey:OnlinePlanCode="self"){return apiGet<CheckoutState>(`${base}member_checkout_state?program=${encodeURIComponent(program)}&plan_key=${encodeURIComponent(planKey)}`);}
export function resumeMemberCheckout(enrollment:string){return apiPost<MemberOrder>(`${base}resume_member_checkout`,{enrollment_id:enrollment});}
