import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useMembershipSelection } from "../context/MembershipContext";
import { getMembershipOffers } from "../services/commerceService";
import { ONLINE_PLANS, isOnlinePlan } from "../config/onlinePlans";
import { useSearchParams } from "react-router-dom";

const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount);

export default function MembershipPlansPage() {
  const [params, setParams] = useSearchParams();
  const { memberships, selectedEnrollmentId } = useMembershipSelection();
  const selected = memberships.find(m => m.enrollmentId === selectedEnrollmentId);
  const program = params.get("program") || selected?.program || "";
  const requestedPlan = params.get("plan");
  const planKey = isOnlinePlan(requestedPlan) ? requestedPlan : "self";
  const invalidPlan = requestedPlan !== null && !isOnlinePlan(requestedPlan);
  const planInfo = ONLINE_PLANS.find(plan => plan.code === planKey)!;
  const offers = useQuery({
    queryKey: ["membership-offers", planKey],
    queryFn: () => getMembershipOffers(planKey),
  });

  const oneMonthPrice = offers.data?.offers.find(offer => offer.durationMonths === 1)?.amountPayable;
  const isActiveTrial = selected?.isTrial === true && selected.status === "Active";
  const isPaidPlan = selected?.planCode === planKey && !selected.isTrial && selected.status === "Active";

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/dashboard" className="text-sm font-semibold text-[#2F80ED] hover:text-[#1F6FD1]">
        ← Dashboard
      </Link>

      <h1 className="mt-4 text-3xl font-bold text-[#12395B]">Choose Your Membership</h1>
      <p className="mt-2 text-slate-600">
        Choose your plan and membership duration. Your fitness history stays with your account.
      </p>

      <label className="mt-6 block text-sm font-semibold text-[#12395B]">
        Membership plan
        <select className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900"
          value={planKey}
          onChange={event => setParams({ program, plan: event.target.value })}>
          {ONLINE_PLANS.map(plan => <option key={plan.code} value={plan.code}>{plan.name}</option>)}
        </select>
      </label>
      <p className="mt-2 text-sm text-slate-600">{planInfo.description}</p>
      {invalidPlan && <p role="alert" className="mt-3 text-sm text-red-700">Unknown membership plan. Please select a valid plan.</p>}
      {isPaidPlan && selected?.program === program && (
        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#12395B]">
          <p className="font-semibold">Renew without losing any paid days.</p>
          <p className="mt-1 text-slate-700">
            Your current membership remains active through {selected.endDate}.
            Your renewal will start on the next eligible date shown at checkout.
          </p>
        </div>
      )}
      {isActiveTrial && planKey === "self" && (
        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#12395B]">
          <p className="font-semibold">Keep every day of your free trial.</p>
          <p className="mt-1 text-slate-700">
            You can purchase your membership today. Your paid plan will begin after your trial ends
            {selected.endDate ? ` (${selected.endDate})` : ""}, so no trial days are lost.
          </p>
        </div>
      )}

      {offers.isPending && <p className="mt-6 text-slate-600">Loading membership prices…</p>}
      {offers.isError && (
        <p role="alert" className="mt-6 text-red-700">
          Unable to load membership prices. Please try again later.
        </p>
      )}

      {offers.data && !invalidPlan && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {offers.data.offers.map(offer => {
            const recommended = offer.durationMonths === 6;
            const bestValue = offer.durationMonths === 12;
            const savings = oneMonthPrice == null
              ? 0
              : Math.max(0, oneMonthPrice * offer.durationMonths - offer.amountPayable);

            return (
              <section
                key={offer.durationMonths}
                className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${
                  recommended ? "border-[#2F80ED] ring-1 ring-[#2F80ED]/20" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-semibold text-[#12395B]">
                    {offer.durationMonths} {offer.durationMonths === 1 ? "month" : "months"}
                  </h2>
                  {recommended && (
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2F80ED]">
                      Recommended
                    </span>
                  )}
                  {bestValue && (
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2F80ED]">
                      Best Value
                    </span>
                  )}
                </div>

                <p className="mt-4 text-3xl font-bold text-[#12395B]">
                  {money(offer.monthlyEquivalent)}
                  <span className="text-base font-normal text-slate-500">/month</span>
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Total payable today: <span className="font-semibold">{money(offer.amountPayable)}</span>
                </p>
                {savings > 0 && (
                  <p className="mt-3 text-sm font-semibold text-[#2F80ED]">
                    Save {money(savings)} vs. monthly membership
                  </p>
                )}

                <Link
                  to={`/membership-checkout?program=${encodeURIComponent(program)}&months=${offer.durationMonths}&plan=${encodeURIComponent(planKey)}`}
                  className="mt-5 inline-flex w-fit items-center justify-center rounded-xl bg-[#2F80ED] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1F6FD1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F80ED]"
                >
                  Continue to Checkout →
                </Link>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
