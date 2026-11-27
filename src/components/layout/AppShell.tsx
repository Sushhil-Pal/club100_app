import MembershipSelector from "../navigation/MembershipSelector";
import {
  Outlet, useLocation,
} from "react-router-dom";

import MobileHeader from "./MobileHeader";

import BottomNavigation from "../navigation/BottomNavigation";

import DesktopSidebar from "../navigation/DesktopSidebar";

import InstallAppBanner from "../pwa/InstallAppBanner";

import PwaInstallationTracker from "../pwa/PwaInstallationTracker";

import PushNotificationPrompt from "../push/PushNotificationPrompt";
import ReferralClaimNotice from "../referrals/ReferralClaimNotice";

export default function AppShell() {
  const {pathname}=useLocation();
  const isDashboard = ["/dashboard", "/schedule", "/my-programs", "/explore", "/membership-plans", "/membership-checkout", "/wallet", "/my-purchases"].includes(pathname) || pathname.startsWith("/my-programs/") || pathname.startsWith("/explore/");
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <PwaInstallationTracker />

      <MobileHeader />

      <div className={`mx-auto flex ${isDashboard?"max-w-[1600px]":"max-w-7xl"}`}>
        <DesktopSidebar />

        <main className="min-h-screen min-w-0 flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-8 md:pt-8">
          <InstallAppBanner />

          <PushNotificationPrompt />
          <ReferralClaimNotice />

          {!isDashboard && <div className="mb-4 md:hidden"><MembershipSelector /></div>}
          <Outlet />
        </main>
      </div>

      <BottomNavigation />
    </div>
  );
}