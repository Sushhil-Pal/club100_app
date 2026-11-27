// ERP Self workout windows are site-local (Club100 operates in Asia/Kolkata).
// Explicit timezone offsets, when returned, take precedence. This is a display
// guard only: a client clock must never turn a server-denied workout into an allowed one.
export type WorkoutAccess = "Locked" | "Available" | "Expired";
export type WorkoutWindow = { accessState: WorkoutAccess; availableFrom: string; availableUntil: string };
function timestamp(value: string): number {
  if (typeof value !== "string") return NaN;
  const iso = value.trim().replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) return NaN;
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+05:30`);
}
export function effectiveWorkoutAccess(workout: WorkoutWindow, now = Date.now()): WorkoutAccess {
  if (workout.accessState === "Expired") return "Expired";
  const start = timestamp(workout.availableFrom), end = timestamp(workout.availableUntil);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(now) || end < start) return "Locked";
  if (now > end) return "Expired";
  if (now < start || workout.accessState !== "Available") return "Locked";
  return "Available";
}
