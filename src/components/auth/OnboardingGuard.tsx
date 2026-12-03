import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { expertAuthDestination } from "../../utils/postAuthDestination";

import { getCurrentMember } from "../../services/memberService";

export default function OnboardingGuard() {
  const location = useLocation();
  const memberQuery = useQuery({
    queryKey: ["current-member"],
    queryFn: getCurrentMember,
  });

  if (memberQuery.isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-slate-500">
              Loading your Club100 account...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (
    memberQuery.isError ||
    !memberQuery.data
  ) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="font-medium text-red-600">
              We couldn&apos;t load your Club100 profile.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const member = memberQuery.data;

  if (
    member.onboardingStatus !==
    "Completed"
  ) {
    const path = location.pathname;
    // Appointment-only customers do not need a fitness profile.
    // Authentication and member-role checks remain in the parent routes.
    if (expertAuthDestination(path) ||
        /^\/explore\/experts\/checkout\/[^/]+$/.test(path) ||
        ["/my-appointments", "/wallet", "/profile", "/explore"].includes(path) ||
        /^\/explore\/[^/]+$/.test(path)) {
      return <Outlet />;
    }
    return (
      <Navigate
        to="/onboarding"
        replace
      />
    );
  }

  return <Outlet />;
}