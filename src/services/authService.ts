import {
  apiGet,
  apiPost,
  clearCsrfToken,
} from "./api";

export type AppRole =
  | "member"
  | "trainer";

export type AuthMember = {
  id: string;
  fullName: string;
  onboardingStatus: string;
};

export type AuthTrainer = {
  id: string;
  trainerName: string;
  trainerType: string | null;
};

export type AppUserContext = {
  user: string;
  roles: AppRole[];
  member: AuthMember | null;
  trainer: AuthTrainer | null;
};

export type LoginResponse =
  AppUserContext & {
    success: boolean;
  };

export type RegisterResponse =
  AppUserContext & {
    success: boolean;

    registrationType:
      | "ExistingMember"
      | "NewMember";
  };

export type RegisterInput = {
  fullName: string;
  mobile: string;
  email?: string;
  password: string;
  registrationToken?: string;
  referralCode?: string;
};

export type RegistrationContext = {
  success: boolean;
  member: string;
  fullName: string;
  mobile: string;
  email: string;
  memberType: string;
  onboardingStatus: string;
};

export type SessionStatus = {
  authenticated: boolean;
  user: string | null;
  roles: AppRole[];
  member: AuthMember | null;
  trainer: AuthTrainer | null;
};

// Notify other open tabs that their cookie-backed session may have changed.
export const AUTH_SESSION_CHANGE_KEY = "club100_auth_session_change_v1";
function sessionChanged(): void {
  clearCsrfToken();
  try { localStorage.setItem(AUTH_SESSION_CHANGE_KEY, `${Date.now()}-${Math.random()}`); }
  catch { /* storage can be unavailable */ }
}

export async function login(
  loginId: string,
  password: string
): Promise<LoginResponse> {
  clearCsrfToken();
  const result = await apiPost<LoginResponse>(
    "/api/method/club100_core.api.auth.login",
    {
      // New generic login identifier.
      login_id: loginId,

      // Keep this temporarily for backwards
      // compatibility with member mobile login.
      mobile: loginId,

      password,
    }
  );
  if (result.success) sessionChanged();
  return result;
}

export async function getRegistrationContext(
  registrationToken: string
): Promise<RegistrationContext> {
  return apiPost<RegistrationContext>(
    "/api/method/club100_core.api.auth.registration_context",
    {
      registration_token: registrationToken,
    }
  );
}

export async function register(
  input: RegisterInput
): Promise<RegisterResponse> {
  clearCsrfToken();
  const result = await apiPost<RegisterResponse>(
    "/api/method/club100_core.api.auth.register",
    {
      full_name: input.fullName,
      mobile: input.mobile,
      email: input.email ?? "",
      password: input.password,
      registration_token:
        input.registrationToken ?? "",
      referral_code: input.referralCode ?? "",
    }
  );
  if (result.success) sessionChanged();
  return result;
}

export async function logout(): Promise<{
  success: boolean;
}> {
  const result = await apiPost<{
    success: boolean;
  }>(
    "/api/method/club100_core.api.auth.logout"
  );

  sessionChanged();
  if (!result.success || (await getSessionStatus()).authenticated) {
    throw new Error("Sign out could not be confirmed. Please try again.");
  }
  return result;
}

export async function getSessionStatus(): Promise<SessionStatus> {
  return apiGet<SessionStatus>(
    "/api/method/club100_core.api.auth.session_status"
  );
}

export type PasswordResetRequestResponse = {
  success: boolean;
  message: string;
};

export type ResetPasswordResponse = {
  success: boolean;
  message: string;
};

export async function requestPasswordReset(
  mobile: string
): Promise<PasswordResetRequestResponse> {
  return apiPost<PasswordResetRequestResponse>(
    "/api/method/club100_core.api.auth.request_password_reset",
    {
      mobile,
    }
  );
}

export async function resetPassword(
  token: string,
  password: string
): Promise<ResetPasswordResponse> {
  return apiPost<ResetPasswordResponse>(
    "/api/method/club100_core.api.auth.reset_password",
    {
      token,
      password,
    }
  );
}

export type MarkPwaInstalledResponse = {
  success: boolean;

  updated: (
    | "member"
    | "trainer"
  )[];
};

export async function markPwaInstalled(): Promise<MarkPwaInstalledResponse> {
  return apiPost<MarkPwaInstalledResponse>(
    "/api/method/club100_core.api.auth.mark_pwa_installed"
  );
}