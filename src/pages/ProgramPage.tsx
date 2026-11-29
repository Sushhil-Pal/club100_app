import { MemberGuidance } from "../components/guidance/Guidance";
import Recommendations from "../components/recommendations/Recommendations";
import { useMembershipSelection } from "../context/MembershipContext";
import {
  useQuery,
} from "@tanstack/react-query";

import {
  Link,
} from "react-router-dom";

import { programSchedulePath, programDetailsPath } from "../services/programGroups";
import PageContainer from "../components/layout/PageContainer";
import AssessmentJourneyCard from "../components/assessment/AssessmentJourneyCard";
import SelfWeeklyWorkouts from "../components/self/SelfWeeklyWorkouts";
import TrainingJourneyCard from "../components/training/TrainingJourneyCard";

import {
  getCurrentProgram,
} from "../services/programService";

import {
  getAssessmentContext,
  getMemberSchedule,
  type MemberScheduleSession,
} from "../services/memberService";

function formatDate(
  value: string | null
) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(
      `${value}T00:00:00`
    );

  return date.toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function formatShortDate(
  value: string
) {
  const date =
    new Date(
      `${value}T00:00:00`
    );

  return date.toLocaleDateString(
    undefined,
    {
      weekday: "short",
      day: "numeric",
      month: "short",
    }
  );
}

function formatTime(
  value: string | null
) {
  if (!value) {
    return "—";
  }

  const parts =
    value.split(":");

  if (parts.length < 2) {
    return value;
  }

  const hours =
    Number(parts[0]);

  const minutes =
    Number(parts[1]);

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes)
  ) {
    return value;
  }

  const date =
    new Date();

  date.setHours(
    hours,
    minutes,
    0,
    0
  );

  return date.toLocaleTimeString(
    undefined,
    {
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function getWeekBounds() {
  const today =
    new Date();

  today.setHours(
    0,
    0,
    0,
    0
  );

  const day =
    today.getDay();

  const daysFromMonday =
    day === 0
      ? 6
      : day - 1;

  const start =
    new Date(today);

  start.setDate(
    today.getDate() -
      daysFromMonday
  );

  const end =
    new Date(start);

  end.setDate(
    start.getDate() + 6
  );

  end.setHours(
    23,
    59,
    59,
    999
  );

  return {
    start,
    end,
  };
}

function isThisWeek(
  sessionDate: string
) {
  const {
    start,
    end,
  } = getWeekBounds();

  const date =
    new Date(
      `${sessionDate}T00:00:00`
    );

  return (
    date >= start &&
    date <= end
  );
}

function SessionStatusBadge({
  status,
}: {
  status: string;
}) {
  let className =
    "bg-blue-50 text-[#2F80ED]";

  if (
    status === "Available Now"
  ) {
    className =
      "bg-green-50 text-green-700";
  } else if (
    status === "Access Ended"
  ) {
    className =
      "bg-slate-100 text-slate-600";
  } else if (
    status === "Completed"
  ) {
    className =
      "bg-green-50 text-green-700";
  } else if (
    status === "Live"
  ) {
    className =
      "bg-green-50 text-green-700";
  } else if (
    status === "Cancelled"
  ) {
    className =
      "bg-red-50 text-red-700";
  }

  return (
    <span
      className={[
        "rounded-full px-3 py-1 text-xs font-semibold",
        className,
      ].join(" ")}
    >
      {status === "Live"
        ? "Live Now"
        : status}
    </span>
  );
}

function WeekSessionRow({
  session,
}: {
  session:
    MemberScheduleSession;
}) {
  const isSelfGuided =
    session.sessionType ===
    "Self Guided";

  const displayStatus =
    isSelfGuided
      ? session.status ===
        "Cancelled"
        ? "Cancelled"
        : session.contentAccess
            ?.state ===
          "Available"
        ? "Available Now"
        : session.contentAccess
            ?.state ===
          "Expired"
        ? "Access Ended"
        : "Scheduled"
      : session.status;

  return (
    <Link
      to={`/session/${session.id}`}
      className="flex items-center justify-between gap-4 py-4 transition hover:bg-slate-50"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-500">
          {formatShortDate(
            session.sessionDate
          )}
        </p>

        <p className="mt-1 font-semibold text-slate-800">
          {isSelfGuided
            ? session.workout
                ?.title ||
              session.program
                .name
            : session.sessionTitle || session.program
                .name}
        </p>

        <p className="mt-1 text-sm text-slate-500">
          {formatTime(
            session.startTime
          )}
          {" – "}
          {formatTime(
            session.endTime
          )}
          {" • "}
          {isSelfGuided
            ? "Self-Guided"
            : session.deliveryMode}
        </p>
      </div>

      <SessionStatusBadge
        status={
          displayStatus
        }
      />
    </Link>
  );
}

export default function ProgramPage() {
  const {memberships, selectedEnrollmentId}=useMembershipSelection();
  const selectedMembership = memberships.find(m => m.enrollmentId === selectedEnrollmentId);
  const guided = selectedMembership?.deliveryModel === "Guided Program";
  const scheduledTrainerLed = !!selectedMembership &&
    ["group", "group-plus", "focus", "coach"].includes(selectedMembership.planCode ?? "") &&
    selectedMembership.status === "Scheduled";
  const onboardingComplete = selectedMembership?.trainingOnboardingStatus === "Completed";
  // ---------------------------------------------------------
  // Queries
  // ---------------------------------------------------------

  const programQuery =
    useQuery({
      queryKey: [
        "current-program", selectedEnrollmentId,
      ],

      queryFn:()=>getCurrentProgram(selectedEnrollmentId),
      enabled: !scheduledTrainerLed,
    });

  const scheduleQuery =
    useQuery({
      queryKey: [
        "member-schedule", selectedEnrollmentId,
      ],

      queryFn:()=>getMemberSchedule(selectedEnrollmentId),
      enabled: !scheduledTrainerLed || onboardingComplete,

      refetchInterval:
        30000,
    });

  const assessmentContextQuery =
    useQuery({
      queryKey: [
        "member-assessment-context", selectedEnrollmentId,
      ],

      queryFn:()=>getAssessmentContext(selectedEnrollmentId),
      enabled: !guided,
    });

  // ---------------------------------------------------------
  // Loading
  // ---------------------------------------------------------

  if (
    (!scheduledTrainerLed && programQuery.isLoading) ||
    ((!scheduledTrainerLed || onboardingComplete) && scheduleQuery.isLoading) ||
    assessmentContextQuery.isLoading
  ) {
    return (
      <PageContainer>
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-slate-500">
            Loading your program...
          </p>
        </div>
      </PageContainer>
    );
  }

  // ---------------------------------------------------------
  // Error
  // ---------------------------------------------------------

  if (
    (!scheduledTrainerLed && programQuery.isError) ||
    ((!scheduledTrainerLed || onboardingComplete) && scheduleQuery.isError) ||
    assessmentContextQuery.isError
  ) {
    return (
      <PageContainer>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <p className="font-medium text-red-700">
            We couldn&apos;t load your program.
          </p>
        </div>
      </PageContainer>
    );
  }

  if (scheduledTrainerLed) {
    return <PageContainer>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-[#12395B]">My Program</h1>
        <section className="rounded-2xl bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-xl font-semibold text-[#12395B]">{selectedMembership!.program} · {selectedMembership!.plan}</h2>
          <p className="text-sm font-semibold text-blue-700">{onboardingComplete ? "Onboarding complete — training scheduled" : "Onboarding pending"}</p>
          <p className="text-sm text-slate-600">{onboardingComplete
            ? `Training starts ${selectedMembership!.startDate ? formatDate(selectedMembership!.startDate) : "on the confirmed date"}; membership ends ${selectedMembership!.endDate ? formatDate(selectedMembership!.endDate) : "on the confirmed end date"}.`
            : "Our team is arranging your trainer, cohort and schedule. Your paid training period has not started."}</p>
          <p className="text-sm text-slate-600">Training progress and attendance will appear when training begins.</p>
        </section>
        <section className="rounded-2xl bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-semibold text-[#12395B]">Upcoming sessions</h2>
          {onboardingComplete && scheduleQuery.data?.upcoming?.length
            ? scheduleQuery.data.upcoming.map(session => <div key={session.id} className="rounded-xl border border-slate-200 p-4">
                <p className="font-semibold">{formatShortDate(session.sessionDate)} · {formatTime(session.startTime)}</p>
                <p className="text-sm text-slate-600">{session.sessionTitle ? `${session.sessionTitle} · ` : ""}{session.cohort?.name ?? selectedMembership!.program} · {session.trainer?.name ?? "Club100 trainer"}</p>
                <p className="mt-1 text-xs text-slate-500">Preview only — session joining remains restricted.</p>
              </div>)
            : <p className="text-sm text-slate-600">{onboardingComplete ? "No upcoming sessions published yet." : "Sessions appear after cohort assignment."}</p>}
          <Link to={selectedMembership ? programSchedulePath(selectedMembership.program) : "/schedule"} className="text-sm font-semibold text-[#2F80ED]">View Schedule →</Link>
        </section>
      </div>
    </PageContainer>;
  }

  // ---------------------------------------------------------
  // No current program
  // ---------------------------------------------------------

  if (!programQuery.data) {
    return (
      <PageContainer>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-[#12395B] md:text-4xl">
              My Program
            </h1>

            <p className="mt-2 text-slate-600">
              Your Club100 training program will appear here.
            </p>
          </div>

          <section className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-[#2F80ED]">
              C100
            </div>

            <h2 className="mt-5 text-xl font-semibold text-slate-900">
              No active program yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-slate-500">
              You&apos;re registered with Club100. Once a program is assigned to you, your schedule and program details will appear here.
            </p>
          </section>
        </div>
      </PageContainer>
    );
  }

  // ---------------------------------------------------------
  // Data
  // ---------------------------------------------------------

  const program =
    programQuery.data;

  const schedule =
    scheduleQuery.data;

  const assessmentContext =
    assessmentContextQuery.data ??
    null;

  const isSelfPlan =
    Boolean(
      assessmentContext?.plan?.code ===
        "self"
    );

  const allSessions = [
    ...(schedule?.upcoming ??
      []),

    ...(schedule?.past ??
      []),
  ];

  const weekSessions =
    allSessions
      .filter(
        (session) =>
          session.program.id ===
            program.id &&
          isThisWeek(
            session.sessionDate
          )
      )
      .sort(
        (a, b) => {
          const dateCompare =
            a.sessionDate.localeCompare(
              b.sessionDate
            );

          if (
            dateCompare !== 0
          ) {
            return dateCompare;
          }

          return (
            a.startTime ??
            ""
          ).localeCompare(
            b.startTime ??
              ""
          );
        }
      );

  const completion =
    Math.min(
      Math.max(
        program.completionPercentage ?? 0,
        0
      ),
      100
    );

  // ---------------------------------------------------------
  // UI
  // ---------------------------------------------------------

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}

        <div>
          <h1 className="text-3xl font-bold text-[#12395B] md:text-4xl">
            My Program
          </h1>

          <p className="mt-2 text-slate-600">
            {guided ? "Your guided program, membership and sessions in one place." : isSelfPlan
              ? "Your program, membership, fitness assessment and progress in one place."
              : "Track your Club100 training journey, sessions and attendance."}
          </p>
        </div>

        {/* Program summary */}

        {isSelfPlan &&
        assessmentContext?.plan &&
        assessmentContext.enrollment ? (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="bg-gradient-to-r from-[#12395B] to-[#2F80ED] p-6 text-white">
              <p className="text-sm font-semibold uppercase tracking-wide text-blue-100">
                Active Program
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {program.name}
              </h2>

              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
                  Self-Guided
                </span>
              </div>

              {(assessmentContext.enrollment.startDate ||
                assessmentContext.enrollment.endDate) && (
                <p className="mt-3 text-sm text-blue-100">
                  {formatDate(
                    assessmentContext.enrollment.startDate ??
                      null
                  )}
                  {" – "}
                  {formatDate(
                    assessmentContext.enrollment.endDate ??
                      null
                  )}
                </p>
              )}
            </div>

            <div className="p-6">
              <p className="text-sm leading-7 text-slate-600">
                Your Self plan gives you scheduled guided Club100 workouts that you complete independently, together with fitness assessment and progress tracking.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Plan
                  </p>

                  <p className="mt-1 font-semibold text-[#12395B]">
                    {assessmentContext.plan.name}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Training Style
                  </p>

                  <p className="mt-1 font-semibold text-[#12395B]">
                    Self-Guided
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Assessment
                  </p>

                  <p className="mt-1 font-semibold text-[#12395B]">
                    Self Assessment
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="bg-gradient-to-r from-[#12395B] to-[#2F80ED] p-6 text-white">
              <p className="text-sm font-semibold uppercase tracking-wide text-blue-100">
                Active Program
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {program.name}
              </h2>

              {(program.startDate ||
                program.endDate) && (
                <p className="mt-2 text-sm text-blue-100">
                  {formatDate(
                    program.startDate
                  )}
                  {" – "}
                  {formatDate(
                    program.endDate
                  )}
                </p>
              )}
            </div>

            <div className="p-6">
              {guided ? <p className="text-sm text-slate-600">Guided program · Expert-led sessions</p> : program.pricingModel === "Society Batch" ? (
                <p className="text-sm text-slate-600">
                  Onsite training · Ongoing participation
                </p>
              ) : (
                <>
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="font-medium text-slate-700">
                  Week{" "}
                  {
                    program.currentWeek
                  }{" "}
                  of{" "}
                  {
                    program.totalWeeks
                  }
                </span>

                <span className="font-semibold text-[#2F80ED]">
                  {completion}%
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#2F80ED]"
                  style={{
                    width:
                      `${completion}%`,
                  }}
                />
              </div>

                </>
              )}

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-2xl font-bold text-[#12395B]">
                    {
                      program.sessionsCompleted
                    }
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Sessions attended
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-2xl font-bold text-[#12395B]">
                    {
                      program.attendancePercentage
                    }
                    %
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {program.pricingModel === "Society Batch" ? "Recorded attendance" : "Attendance"}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {selectedMembership && (
          <section className="rounded-2xl bg-white p-5 shadow-sm" aria-label="Membership details">
            <h2 className="text-lg font-semibold text-[#12395B]">Membership Details</h2>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <p><span className="text-slate-500">Plan:</span> <strong>{selectedMembership.plan ?? selectedMembership.planCode ?? "Club100 membership"}</strong></p>
              <p><span className="text-slate-500">Status:</span> <strong>{selectedMembership.status}</strong></p>
              <p><span className="text-slate-500">Starts:</span> {formatDate(selectedMembership.startDate)}</p>
              <p><span className="text-slate-500">Ends:</span> {formatDate(selectedMembership.endDate)}</p>
            </div>
            <Link to={selectedEnrollmentId ? `${programDetailsPath(selectedEnrollmentId)}/training` : "/program-dashboard"} className="mt-4 inline-block text-sm font-semibold text-[#2F80ED]">View training overview →</Link>
            {selectedMembership.planCode !== "self" && !selectedMembership.cohortId && (
              <p className="mt-3 text-sm text-amber-700">Live sessions are not yet assigned to this membership. A cohort and schedule must be assigned before sessions appear.</p>
            )}
          </section>
        )}

        {selectedMembership && <MemberGuidance key={selectedMembership.enrollmentId} enrollmentId={selectedMembership.enrollmentId} />}

        {selectedMembership?.status === "Active" && <Recommendations programId={selectedMembership.program} limit={3}/>}

        {isSelfPlan && assessmentContext?.enrollment?.id && (
          <TrainingJourneyCard
            enrollmentId={assessmentContext.enrollment.id}
            programId={program.id}
          />
        )}

        {isSelfPlan &&
        assessmentContext && (
          <AssessmentJourneyCard
            context={assessmentContext}
            heading="Your Fitness Assessment"
          />
        )}

        {/* Self workouts must come from the virtual workout API, not the session feed. */}
        {isSelfPlan && assessmentContext?.enrollment?.id ? (
          <SelfWeeklyWorkouts enrollmentId={assessmentContext.enrollment.id} />
        ) : !isSelfPlan ? (
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {isSelfPlan
                  ? "This Week's Workouts"
                  : "This Week"}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isSelfPlan
                  ? "Your scheduled guided workouts for the current week."
                  : "Your Club100 sessions for the current week."}
              </p>
            </div>

            <Link
              to={selectedMembership ? programSchedulePath(selectedMembership.program) : "/schedule"}
              className="shrink-0 text-sm font-semibold text-[#2F80ED]"
            >
              Schedule →
            </Link>
          </div>

          {weekSessions.length >
          0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {weekSessions.map(
                (session) => (
                  <WeekSessionRow
                    key={
                      session.id
                    }
                    session={
                      session
                    }
                  />
                )
              )}
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-slate-50 p-5">
              <p className="font-medium text-slate-700">
                {isSelfPlan
                  ? "No workouts this week"
                  : "No sessions this week"}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {isSelfPlan
                  ? "Check your schedule for your next guided workout."
                  : "Check your schedule for your next Club100 session."}
              </p>

              <Link
                to={selectedMembership ? programSchedulePath(selectedMembership.program) : "/schedule"}
                className="mt-4 inline-block text-sm font-semibold text-[#2F80ED]"
              >
                View Schedule →
              </Link>
            </div>
          )}
        </section>

        ) : (
          <section className="rounded-2xl bg-white p-6 text-red-700 shadow-sm">Active Self enrollment not found.</section>
        )}

        {/* Program information */}

        {isSelfPlan &&
        assessmentContext?.plan &&
        assessmentContext.enrollment ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">
              Membership Details
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-500">
                  Plan
                </p>

                <p className="mt-2 font-medium text-slate-800">
                  {assessmentContext.plan.name}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-500">
                  Training Style
                </p>

                <p className="mt-2 font-medium text-slate-800">
                  Self-Guided · Scheduled Workouts
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-500">
                  Membership Started
                </p>

                <p className="mt-2 font-medium text-slate-800">
                  {formatDate(
                    assessmentContext.enrollment.startDate ??
                      null
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-500">
                  Membership Ends
                </p>

                <p className="mt-2 font-medium text-slate-800">
                  {formatDate(
                    assessmentContext.enrollment.endDate ??
                      null
                  )}
                </p>
              </div>
            </div>
          </section>
        ) : (
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            Program Details
          </h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {!guided && program.pricingModel !== "Society Batch" && (
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-500">
                Program Length
              </p>

              <p className="mt-2 font-medium text-slate-800">
                {
                  program.totalWeeks
                }{" "}
                {program.totalWeeks ===
                1
                  ? "week"
                  : "weeks"}
              </p>
            </div>

            )}

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-500">
                Session Duration
              </p>

              <p className="mt-2 font-medium text-slate-800">
                {
                  program.sessionDurationMinutes ??
                  60
                }{" "}
                minutes
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-500">
                Started
              </p>

              <p className="mt-2 font-medium text-slate-800">
                {formatDate(
                  program.startDate
                )}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-500">
                {program.pricingModel === "Society Batch" ? "Membership Valid Until" : "Program Ends"}
              </p>

              <p className="mt-2 font-medium text-slate-800">
                {formatDate(
                  program.endDate
                )}
              </p>
            </div>
          </div>
        </section>
        )}

        {/* Club100 approach */}

        {!guided && <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            Club100 Training
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
            {isSelfPlan
              ? "Your Self plan combines scheduled guided workouts with independent training, fitness assessment and progress tracking so you can train consistently and measure improvement."
              : "Your Club100 program combines varied training with regular participation and progress tracking to help you build fitness consistently."}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {(isSelfPlan
              ? [
                  "Power",
                  "Flow",
                  "Pulse",
                ]
              : [
                  "Power",
                  "Flow",
                  "Pulse",
                  "Play",
                ]
            ).map(
              (item) => (
                <span
                  key={item}
                  className="rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-[#12395B]"
                >
                  {item}
                </span>
              )
            )}
          </div>
        </section>}
      </div>
    </PageContainer>
  );
}