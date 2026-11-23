export const ONLINE_PLANS = [
  { code: "self", name: "Self", description: "Guided recorded workouts" },
  { code: "group", name: "Group", description: "Live coached group training" },
  { code: "group-plus", name: "Group Plus", description: "Smaller live coached groups" },
  { code: "focus", name: "Focus", description: "Focused live coaching" },
  { code: "coach", name: "Coach", description: "Small-group coaching" },
] as const;
export type OnlinePlanCode = (typeof ONLINE_PLANS)[number]["code"];
export const isOnlinePlan = (value: string | null): value is OnlinePlanCode =>
  ONLINE_PLANS.some(plan => plan.code === value);
export const onlinePlanName = (value: string | null | undefined) =>
  ONLINE_PLANS.find(plan => plan.code === value)?.name || value || "Membership";
