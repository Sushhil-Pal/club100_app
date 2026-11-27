import { NavLink, useLocation } from "react-router-dom";

import { useMembershipNavigation } from "./useMembershipNavigation";

export default function BottomNavigation() {
  const location = useLocation();
  const { items } = useMembershipNavigation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white md:hidden">
      <div className="mx-auto grid max-w-md"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-current={item.to==="/dashboard#my-programs"?(location.pathname==="/dashboard"&&location.hash==="#my-programs"?"location":false):item.to==="/dashboard"&&location.hash?false:undefined}
            className={({ isActive }) =>
              [
                "px-2 py-3 text-center text-xs font-medium",
                (item.to==="/dashboard#my-programs"?location.pathname==="/dashboard"&&location.hash==="#my-programs":item.to==="/dashboard"?isActive&&!location.hash:isActive) ? "text-[#2F80ED]" : "text-slate-500",
              ].join(" ")
            }
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}