import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import PageContainer from "../layout/PageContainer";
import { useMembershipSelection } from "../../context/MembershipContext";
import { getMemberSchedule } from "../../services/memberService";

const trainerCodes = new Set(["group", "group-plus", "focus", "coach"]);

function friendlyDate(value: string | null | undefined) {
  if (!value) return "To be confirmed";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function friendlyTime(value: string | null | undefined) {
  if (!value) return "Time to be confirmed";
  const parts = value.split(":");
  if (parts.length < 2) return value;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function TrainingOnboardingGate({ children, scheduleView = false }: { children: ReactNode; scheduleView?: boolean }) {
  const { memberships, selectedEnrollmentId, loading, error, refresh } = useMembershipSelection();
  const membership = memberships.find(m => m.enrollmentId === selectedEnrollmentId);
  const trainingNotStarted = !!membership && trainerCodes.has(membership.planCode ?? "") && membership.status === "Scheduled";
  const completed = membership?.trainingOnboardingStatus === "Completed";
  const schedule = useQuery({
    queryKey: ["member-schedule", selectedEnrollmentId],
    queryFn: () => getMemberSchedule(selectedEnrollmentId),
    enabled: !loading && !error && trainingNotStarted && completed && !!selectedEnrollmentId,
    refetchInterval: 30_000,
  });

  if (loading) return <PageContainer><p className="p-5">Loading membership…</p></PageContainer>;
  if (error) return <PageContainer><p className="p-5 text-red-700">Unable to load your membership.</p></PageContainer>;
  if (!trainingNotStarted) return <>{children}</>;

  return <PageContainer>
    <div className="space-y-5 py-5">
      <h1 className="text-2xl font-bold text-[#12395B]">{scheduleView ? "Your Schedule" : "Your Club100 membership"}</h1>
      {!scheduleView && <section className="rounded-2xl bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment confirmed</p>
        <h2 className="mt-2 text-xl font-bold text-[#12395B]">{membership.plan} · {membership.program}</h2>
        <p className="mt-2 font-semibold text-amber-700">{completed ? "Onboarding complete — training scheduled" : "Onboarding pending"}</p>
        <p className="mt-3 text-sm leading-6 text-slate-700">
          {completed
            ? `Your training starts ${friendlyDate(membership.startDate)}. Membership validity ends ${friendlyDate(membership.endDate)}. You can preview upcoming sessions now; joining is permitted only within the session access window.`
            : "Our team will arrange your trainer, cohort and first session. Your paid training period has not started and no membership days are being consumed."}
        </p>
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
          <button type="button" onClick={refresh} className="text-blue-700 underline">Refresh status</button>
          <Link to="/my-purchases" className="text-blue-700 underline">View purchase</Link>
          {completed && <Link to="/schedule" className="text-blue-700 underline">View schedule</Link>}
          <Link to="/assessment" className="text-blue-700 underline">Assessments</Link>
        </div>
      </section>}
      <section className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-[#12395B]">{scheduleView ? "Upcoming sessions" : "Your next session"}</h2>
        {!completed ? <p className="text-sm text-slate-600">Your sessions will appear once your trainer and cohort are assigned.</p> :
        schedule.isPending ? <p className="text-sm text-slate-600">Loading scheduled sessions…</p> :
        schedule.isError ? <p className="text-sm text-red-700">Could not load your sessions. Please try refreshing the page.</p> :
        !schedule.data?.upcoming?.length ? <p className="text-sm text-slate-600">No upcoming sessions are currently published for your cohort.</p> :
        (scheduleView ? schedule.data.upcoming : schedule.data.upcoming.slice(0, 1)).map(session =>
          <div key={session.id} className="rounded-xl border border-slate-200 p-4 space-y-1">
            <p className="font-semibold text-[#12395B]">{friendlyDate(session.sessionDate)} · {friendlyTime(session.startTime)}</p>
            <p className="text-sm text-slate-700">{session.cohort?.name ?? membership.program}{session.trainer?.name ? ` · ${session.trainer.name}` : ""}</p>
            <p className="text-xs text-slate-500">Session access is not yet available. Joining remains restricted until your training starts and the session access window opens.</p>
          </div>
        )}
        {!scheduleView && completed && <Link className="text-sm font-semibold text-blue-700 underline" to="/schedule">See full schedule</Link>}
      </section>
    </div>
  </PageContainer>;
}
