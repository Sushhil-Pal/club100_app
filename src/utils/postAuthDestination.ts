// The marketing site may request only explicitly allowed internal destinations.
// No arbitrary `next` URLs or redirects are accepted.
const KEY = "club100_post_auth_destination";
const FREE_PATH = "/free-assessment";
const TRIAL_PATH = "/free-trial";
const ALLOWED = [FREE_PATH, TRIAL_PATH];

// Only the expert directory and a single service-name path segment are allowed.
// Reject encoded separators, nested checkout paths, external URLs and dot segments.
export function isAllowedPostAuthDestination(path: string): boolean {
  if (ALLOWED.includes(path) || path === "/explore/experts") return true;
  const match = /^\/explore\/experts\/([^/?#]+)$/.exec(path);
  if (!match) return false;
  try {
    const id = decodeURIComponent(match[1]);
    return id.length > 0 && id.length <= 140 && id.trim() === id &&
      id !== "." && id !== ".." && !/[\\/%?#\x00-\x1f\x7f]/.test(id);
  } catch { return false; }
}

export function expertAuthDestination(path: string): string | null {
  return path.startsWith("/explore/experts") && isAllowedPostAuthDestination(path)
    ? path : null;
}

export function rememberPostAuthDestination(path: string): void {
  if (isAllowedPostAuthDestination(path)) sessionStorage.setItem(KEY, path);
}


export function captureAssessmentDestination(search: string): void {
  const next = new URLSearchParams(search).get("next");
  if (next) rememberPostAuthDestination(next);
}

export function postAuthDestination(): string {
  const path = sessionStorage.getItem(KEY);
  return path && isAllowedPostAuthDestination(path) ? path : "/dashboard";
}

export function consumePostAuthDestination(): string {
  const path = postAuthDestination();
  sessionStorage.removeItem(KEY);
  return path;
}

export function assessmentAuthLink(path: "/login" | "/register"): string {
  const target = postAuthDestination();
  return isAllowedPostAuthDestination(target)
    ? `${path}?next=${encodeURIComponent(target)}` : path;
}
