import MembershipSelector from "./MembershipSelector";
import { NavLink, useLocation } from "react-router-dom";

import { useMembershipNavigation } from "./useMembershipNavigation";

export default function DesktopSidebar() {
  const location = useLocation();
  const isDashboard = ["/dashboard", "/schedule"].includes(location.pathname);
  const { items } = useMembershipNavigation();
  return (
    <aside className="hidden min-h-screen w-64 shrink-0 border-r border-slate-200 bg-white p-6 md:block">
      <div className="mb-8 text-2xl font-bold text-[#12395B]">
        Club<span className="text-[#2F80ED]">100</span>
      </div>

      {!isDashboard && <div className="mb-5"><MembershipSelector /></div>}
      <nav className="space-y-2">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-current={item.to==="/dashboard#my-programs"?(location.pathname==="/dashboard"&&location.hash==="#my-programs"?"location":false):item.to==="/dashboard"&&location.hash?false:undefined}
            className={({ isActive }) =>
              [
                "block rounded-xl px-4 py-3 text-sm font-medium transition",
                (item.to==="/dashboard#my-programs"?location.pathname==="/dashboard"&&location.hash==="#my-programs":item.to==="/dashboard"?isActive&&!location.hash:isActive)
                  ? "bg-blue-50 text-[#2F80ED]"
                  : "text-slate-600 hover:bg-slate-50",
              ].join(" ")
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}