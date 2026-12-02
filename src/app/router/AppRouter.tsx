import TrainerAppointmentDetailPage from "../../pages/trainer/TrainerAppointmentDetailPage";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  Link,
} from "react-router-dom";

import { useEffect, type ReactNode } from "react";
import MyProgramsPage from "../../pages/MyProgramsPage";
import ExplorePage from "../../pages/ExplorePage";
import ExploreProgramPage from "../../pages/ExploreProgramPage";
import AppointmentCheckoutPage from "../../pages/AppointmentCheckoutPage";
import MyAppointmentsPage from "../../pages/MyAppointmentsPage";
import ExpertServicesPage from "../../pages/ExpertServicesPage";
import AppShell from "../../components/layout/AppShell";
import MemberMembershipLayout from "../../components/layout/MemberMembershipLayout";
import { useMembershipSelection } from "../../context/MembershipContext";
import TrainerAppShell from "../../components/layout/TrainerAppShell";

import ProtectedRoute from "../../components/auth/ProtectedRoute";
import MemberRoute from "../../components/auth/MemberRoute";
import MembershipRequiredRoute from "../../components/auth/MembershipRequiredRoute";
import TrainerRoute from "../../components/auth/TrainerRoute";
import OnboardingGuard from "../../components/auth/OnboardingGuard";

import LoginPage from "../../pages/LoginPage";
import RegisterPage from "../../pages/RegisterPage";
import ForgotPasswordPage from "../../pages/ForgotPasswordPage";
import ResetPasswordPage from "../../pages/ResetPasswordPage";

import OnboardingPage from "../../pages/OnboardingPage";

import DashboardPage from "../../pages/DashboardPage";
import UnifiedDashboardPage from "../../pages/UnifiedDashboardPage";
import SchedulePage from "../../pages/SchedulePage";
import ProgressPage from "../../pages/ProgressPage";
import ProgramPage from "../../pages/ProgramPage";
import ProfilePage from "../../pages/ProfilePage";
import MyWalletPage from "../../pages/MyWalletPage";

import SessionPage from "../../pages/SessionPage";
import SelfWorkoutDetailPage from "../../pages/SelfWorkoutDetailPage";
import SelfWorkoutScheduleSettingsPage from "../../pages/SelfWorkoutScheduleSettingsPage";
import FeedbackPage from "../../pages/FeedbackPage";

import TrainerTodayPage from "../../pages/trainer/TrainerTodayPage";
import TrainerMembersPage from "../../pages/trainer/TrainerMembersPage";
import TrainerAssessmentsPage from "../../pages/trainer/TrainerAssessmentsPage";
import TrainerSessionsPage from "../../pages/trainer/TrainerSessionsPage";
import TrainerProfilePage from "../../pages/trainer/TrainerProfilePage";
import TrainerMemberDetailPage from "../../pages/trainer/TrainerMemberDetailPage";
import TrainerStartAssessmentPage from "../../pages/trainer/TrainerStartAssessmentPage";
import TrainerAssessmentPage from "../../pages/trainer/TrainerAssessmentPage";
import TrainerAssessmentResultPage from "../../pages/trainer/TrainerAssessmentResultPage";
import TrainerSessionDetailPage from "../../pages/trainer/TrainerSessionDetailPage";
import MemberAssessmentResultPage from "../../pages/MemberAssessmentResultPage";
import SelfAssessmentHomePage from "../../pages/SelfAssessmentHomePage";
import SelfAssessmentPage from "../../pages/SelfAssessmentPage";
import FreeTrialPage from "../../pages/FreeTrialPage";
import MembershipPlansPage from "../../pages/MembershipPlansPage";
import MemberCheckoutPage from "../../pages/MemberCheckoutPage";
import PurchaseHistoryPage from "../../pages/PurchaseHistoryPage";

// The legacy MembershipRequiredRoute waits for an Active-only current-program
// query. Trainer-led paid memberships remain Scheduled until their first session,
// so their read-only My Program view must bypass that particular guard.
// Other enrollment types retain the existing membership guard.
function ProgramMembershipRoute() {
  const { memberships, selectedEnrollmentId, loading, error } = useMembershipSelection();
  const membership = memberships.find(m => m.enrollmentId === selectedEnrollmentId);
  const scheduledTrainerLed = !loading && !error && !!membership &&
    membership.status === "Scheduled" &&
    ["group", "group-plus", "focus", "coach"].includes(membership.planCode ?? "");

  if (scheduledTrainerLed) return <ProgramPage />;
  return <MembershipRequiredRoute><ProgramPage /></MembershipRequiredRoute>;
}

// Validate explicit enrollment IDs against the authenticated member's list before
// mounting legacy detail components. Synchronize only for their downstream links.
function ExplicitProgramRoute({children}: {children: ReactNode}) {
  const {enrollmentId}=useParams();
  const {memberships,selectedEnrollmentId,loading,error,refresh,select}=useMembershipSelection();
  const owned=memberships.some(m=>m.enrollmentId===enrollmentId);
  useEffect(()=>{if(!loading&&!error&&owned&&enrollmentId&&selectedEnrollmentId!==enrollmentId) select(enrollmentId);},[loading,error,owned,enrollmentId,selectedEnrollmentId,select]);
  if(loading) return <p className="p-6 text-slate-600">Checking program…</p>;
  if(error) return <div className="p-6 text-red-700">Unable to verify your program. <button className="underline" onClick={refresh}>Retry</button></div>;
  if(!owned) return <div className="p-6 text-slate-700">This program term is not available. <Link className="text-[#2F80ED] underline" to="/my-programs">Back to My Programs</Link></div>;
  if(selectedEnrollmentId!==enrollmentId) return <p className="p-6 text-slate-600">Opening program…</p>;
  return <div className="space-y-4"><Link className="text-sm font-semibold text-[#2F80ED]" to="/my-programs">← My Programs</Link><div key={enrollmentId}>{children}</div></div>;
}

// Progress and general assessment still use a legacy enrollment context. If
// the last program visited was awaiting commencement, choose an active term
// rather than leave a disabled Active-only query in its pending state.
function ActiveContextRoute({children, requireActive=false}: {children: ReactNode; requireActive?: boolean}) {
  const {memberships,selectedEnrollmentId,loading,error,refresh,select}=useMembershipSelection();
  const active=memberships.find(m=>m.status==="Active"&&m.enrollmentId===selectedEnrollmentId)??memberships.find(m=>m.status==="Active");
  const needsSelection=!!active&&active.enrollmentId!==selectedEnrollmentId;
  useEffect(()=>{if(!loading&&!error&&active&&needsSelection) select(active.enrollmentId);},[loading,error,active,needsSelection,select]);
  if(error) return <div className="p-6 text-red-700">Unable to verify your memberships. <button className="underline" onClick={refresh}>Retry</button></div>;
  if(loading||needsSelection) return <p className="p-6 text-slate-600">Checking membership…</p>;
  if(requireActive&&!active) return <Navigate to="/my-programs" replace />;
  return <>{children}</>;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ==================================================
            Public authentication routes
        ================================================== */}

        <Route
          path="/login"
          element={<LoginPage />}
        />

        <Route
          path="/register"
          element={<RegisterPage />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />

        <Route
          path="/reset-password/:token"
          element={<ResetPasswordPage />}
        />

        {/* ==================================================
            Member onboarding

            Authenticated + member role required.
            Completion is NOT required to access onboarding.
        ================================================== */}

        <Route
          element={
            <ProtectedRoute>
              <MemberRoute />
            </ProtectedRoute>
          }
        >
          <Route
            path="/onboarding"
            element={<OnboardingPage />}
          />
        </Route>

        {/* ==================================================
            Member application
        ================================================== */}

        <Route
          element={
            <ProtectedRoute>
              <MemberRoute />
            </ProtectedRoute>
          }
        >
          <Route element={<OnboardingGuard />}>
            <Route element={<MemberMembershipLayout />}>
            {/* ==============================================
                Member application shell
            ============================================== */}

            <Route element={<AppShell />}>
              <Route
                path="/"
                element={
                  <Navigate
                    to="/dashboard"
                    replace
                  />
                }
              />

              <Route
                path="/dashboard"
                element={<UnifiedDashboardPage />}
              />

              <Route path="/program-dashboard" element={<DashboardPage />} />
              <Route path="/my-programs" element={<MyProgramsPage />} />
              <Route path="/my-programs/:enrollmentId" element={<ExplicitProgramRoute><ProgramMembershipRoute /></ExplicitProgramRoute>} />
              <Route path="/my-programs/:enrollmentId/training" element={<ExplicitProgramRoute><DashboardPage /></ExplicitProgramRoute>} />

              <Route
                path="/schedule"
                element={<SchedulePage />}
              />
              <Route path="/self-schedule/:enrollmentId" element={<MembershipRequiredRoute><SelfWorkoutScheduleSettingsPage /></MembershipRequiredRoute>} />
              <Route path="/self-workout/:id" element={<MembershipRequiredRoute><SelfWorkoutDetailPage /></MembershipRequiredRoute>} />

              <Route
                path="/progress"
                element={<ActiveContextRoute requireActive><MembershipRequiredRoute><ProgressPage /></MembershipRequiredRoute></ActiveContextRoute>}
              />

              <Route
                path="/progress/:assessmentId"
                element={
                    <MemberAssessmentResultPage />
                }
                />

              <Route path="/free-assessment" element={<SelfAssessmentHomePage />} />
              <Route path="/free-trial" element={<FreeTrialPage />} />
              <Route path="/free-assessment/:assessmentId" element={<SelfAssessmentPage />} />

              <Route
                path="/assessment"
                element={<ActiveContextRoute><SelfAssessmentHomePage /></ActiveContextRoute>}
              />

              <Route
                path="/assessment/:assessmentId"
                element={<SelfAssessmentPage />}
              />

              <Route
                path="/program"
                element={<ProgramMembershipRoute />}
              />

              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/my-appointments" element={<MyAppointmentsPage />} />
              <Route path="/explore/experts" element={<ExpertServicesPage />} />
              <Route path="/explore/experts/checkout/:appointmentId" element={<AppointmentCheckoutPage />} />
              <Route path="/explore/experts/:serviceId" element={<ExpertServicesPage />} />
              <Route path="/explore/:programId" element={<ExploreProgramPage />} />
              <Route path="/membership-plans" element={<MembershipPlansPage />} />
              <Route path="/membership-checkout" element={<MemberCheckoutPage />} />
              <Route path="/my-purchases" element={<PurchaseHistoryPage />} />

              <Route path="/wallet" element={<MyWalletPage />} />
              <Route
                path="/profile"
                element={<ProfilePage />}
              />
            </Route>

            {/* ==============================================
                Member immersive routes
            ============================================== */}



            <Route
              path="/session/:id"
              element={<MembershipRequiredRoute><SessionPage /></MembershipRequiredRoute>}
            />

            <Route
              path="/feedback/:sessionId"
              element={<MembershipRequiredRoute><FeedbackPage /></MembershipRequiredRoute>}
            />
            </Route>
          </Route>
        </Route>

        {/* ==================================================
            Trainer application
        ================================================== */}

        <Route
          element={
            <ProtectedRoute>
              <TrainerRoute />
            </ProtectedRoute>
          }
        >
          <Route element={<TrainerAppShell />}>
            <Route path="/trainer/appointment/:appointmentId" element={<TrainerAppointmentDetailPage />} />
            <Route
              path="/trainer"
              element={<TrainerTodayPage />}
            />

            <Route
              path="/trainer/members"
              element={<TrainerMembersPage />}
            />

            <Route
              path="/trainer/assessments"
              element={<TrainerAssessmentsPage />}
            />

            <Route
              path="/trainer/sessions"
              element={<TrainerSessionsPage />}
            />

            <Route
              path="/trainer/profile"
              element={<TrainerProfilePage />}
            />
            <Route
                path="/trainer/members/:memberId"
                element={
                    <TrainerMemberDetailPage />
                }
                />
            <Route
                path="/trainer/assessment/new"
                element={
                    <TrainerStartAssessmentPage />
                }
                />

            <Route
                path="/trainer/assessment/:assessmentId"
                element={
                    <TrainerAssessmentPage />
                }
                />
            <Route
                path="/trainer/assessment/:assessmentId/result"
                element={
                    <TrainerAssessmentResultPage />
                }
                />

            <Route
                path="/trainer/session/:sessionId"
                element={
                    <TrainerSessionDetailPage />
                }
                />
          </Route>

          
        </Route>

        {/* ==================================================
            Fallback
        ================================================== */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}