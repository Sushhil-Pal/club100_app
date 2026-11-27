import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useMembershipSelection } from "../context/MembershipContext";
import { getMemberCatalogue } from "../services/commerceService";
import { getCurrentMember } from "../services/memberService";
import { ONLINE_PLANS, isOnlinePlan } from "../config/onlinePlans";
import { useSearchParams } from "react-router-dom";

const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0,
}).format(amount);

export default function MembershipPlansPage() {
  const [params, setParams] = useSearchParams();
  const { memberships, selectedEnrollmentId } = useMembershipSelection();
  const selected = memberships.find(m => m.enrollmentId === selectedEnrollmentId);
  const member = useQuery({queryKey: ["current-member"], queryFn: getCurrentMember});
  const catalogue = useQuery({
    queryKey: ["member-catalogue", member.data?.id],
    queryFn: getMemberCatalogue,
    enabled: !!member.data?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: false,
  });
  const rows = catalogue.data?.offerings ?? [];
  const programs = Array.from(new Map(rows.map(row => [row.program.id, row.program])).values());
  const program = params.get("program") ?? selected?.program ?? programs[0]?.id ?? "";
  const plans = rows.filter(row => row.program.id === program && isOnlinePlan(row.plan.code));
  const requestedPlan = params.get("plan");
  const planKey = requestedPlan ?? (selected?.program === program ? selected.planCode : null) ?? plans[0]?.plan.code ?? "";
  const offering = plans.find(row => row.plan.code === planKey);
  const planInfo = ONLINE_PLANS.find(plan => plan.code === planKey);
  const oneMonthPrice = offering?.offers.find(offer => offer.durationMonths === 1)?.amountPayable;
  const matching = memberships.find(m => m.program === program && m.planCode === planKey && m.status === "Active");
  const isActiveTrial = matching?.isTrial === true && offering?.purchaseType === "new";
  const isPaidPlan = offering?.checkoutAvailable && offering.purchaseType === "renewal" && matching && !matching.isTrial;
  const ready = catalogue.isSuccess && !catalogue.isFetching && !catalogue.isError && !member.isError;
  const available = ready && offering?.checkoutAvailable === true;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link to={params.get("program") ? `/explore/${encodeURIComponent(program)}` : "/explore"} className="text-sm font-semibold text-[#2F80ED] hover:text-[#1F6FD1]">
        ← Explore program
      </Link>
      <Link to="/explore" className="ml-4 text-sm font-semibold text-[#2F80ED] hover:underline">Explore programs</Link>

      <h1 className="mt-4 text-3xl font-bold text-[#12395B]">Choose Your Membership</h1>
      <p className="mt-2 text-slate-600">
        Choose your plan and membership duration. Your fitness history stays with your account.
      </p>

      <label className="mt-6 block text-sm font-semibold text-[#12395B]">
        Fitness program
        <select className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900"
          value={program} disabled={!ready}
          onChange={event => {
            const nextProgram = event.target.value;
            const nextPlans = rows.filter(row => row.program.id === nextProgram && isOnlinePlan(row.plan.code));
            const nextPlan = nextPlans.find(row => row.plan.code === planKey) ?? nextPlans[0];
            setParams({program: nextProgram, plan: nextPlan?.plan.code ?? ""});
          }}>
          <option value="">Select program</option>
          {program && !programs.some(p => p.id === program) && <option value={program}>{program} (unavailable)</option>}
          {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="mt-6 block text-sm font-semibold text-[#12395B]">
        Membership plan
        <select className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900"
          value={planKey} disabled={!ready}
          onChange={event => setParams({ program, plan: event.target.value })}>
          <option value="">Select plan</option>
          {planKey && !offering && <option value={planKey}>{planKey} (unavailable)</option>}
          {plans.map(row => <option key={row.plan.code} value={row.plan.code}>{row.plan.name}{!row.published ? " (renewal only)" : ""}</option>)}
        </select>
      </label>
      {planInfo && <p className="mt-2 text-sm text-slate-600">{planInfo.description}</p>}
      {ready && !offering && <p role="alert" className="mt-3 text-sm text-red-700">This offering is not available. Select another program or plan.</p>}
      {ready && offering && !offering.checkoutAvailable && (
        <p role="status" className="mt-4 rounded-xl bg-slate-100 p-4 text-sm text-slate-700">
          {offering.purchaseType === "new" && (!offering.newPurchaseAvailable || offering.deliveryReady === false)
            ? "This membership is not currently available for new purchases."
            : "A new checkout is not currently available for this membership. Check your existing membership or pending payment from your dashboard."}
        </p>
      )}
      {isPaidPlan && (
        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#12395B]">
          <p className="font-semibold">Renew without losing any paid days.</p>
          <p className="mt-1 text-slate-700">
            Your current membership remains active through {matching?.endDate}.
            Your renewal will start on the next eligible date shown at checkout.
          </p>
        </div>
      )}
      {isActiveTrial && planKey === "self" && (
        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-[#12395B]">
          <p className="font-semibold">Keep every day of your free trial.</p>
          <p className="mt-1 text-slate-700">
            You can purchase your membership today. Your paid plan will begin after your trial ends
            {matching?.endDate ? ` (${matching.endDate})` : ""}, so no trial days are lost.
          </p>
        </div>
      )}

      {(member.isPending || catalogue.isPending || catalogue.isFetching) && <p className="mt-6 text-slate-600">Loading membership prices…</p>}
      {(member.isError || catalogue.isError) && (
        <p role="alert" className="mt-6 text-red-700">
          Unable to load membership prices. Please try again.
        </p>
      )}

      {ready && offering && offering.offers.length === 0 && <p className="mt-6 text-slate-600">No membership durations are currently available.</p>}
      {ready && offering && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {offering.offers.map(offer => {
            const recommended = available && offer.durationMonths === 6;
            const bestValue = available && offer.durationMonths === 12 && offering.offers.every(other => other.monthlyEquivalent >= offer.monthlyEquivalent);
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

                {available ? <Link
                  to={`/membership-checkout?program=${encodeURIComponent(program)}&months=${offer.durationMonths}&plan=${encodeURIComponent(planKey)}`}
                  className="mt-5 inline-flex w-fit items-center justify-center rounded-xl bg-[#2F80ED] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1F6FD1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F80ED]"
                >
                  {offering.purchaseType === "renewal" ? "Continue to Renewal →" : "Continue to Checkout →"}
                </Link> : <p className="mt-5 text-sm font-semibold text-slate-500">Checkout unavailable</p>}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
