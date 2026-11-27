import { NavLink } from "react-router-dom";

const items = [
  { label: "Home", to: "/dashboard", path: "M3 10l9-7 9 7v11h-6v-7H9v7H3z" },
  { label: "Programs", to: "/my-programs", path: "M12 3l9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5" },
  { label: "Schedule", to: "/schedule", path: "M5 5h14a2 2 0 012 2v13H3V7a2 2 0 012-2z M7 3v4 M17 3v4 M3 10h18" },
  { label: "Explore", to: "/explore", path: "M12 2a10 10 0 100 20 10 10 0 000-20z M16 8l-2 6-6 2 2-6 6-2z" },
  { label: "Profile", to: "/profile", path: "M12 3a4 4 0 100 8 4 4 0 000-8z M4 21v-2a8 8 0 0116 0v2" },
];

export default function BottomNavigation() {
  return <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white md:hidden">
    <div className="mx-auto grid max-w-md grid-cols-5">
      {items.map(item=><NavLink key={item.to} to={item.to} className={({isActive})=>`flex min-w-0 flex-col items-center gap-1 px-1 py-3 text-center text-xs font-medium ${isActive?"text-[#2F80ED]":"text-slate-500"}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d={item.path}/></svg>
        {item.label}
      </NavLink>)}
    </div>
  </nav>;
}
