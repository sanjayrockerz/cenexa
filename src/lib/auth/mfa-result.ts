export type MfaGuardFailure = {
  ok: false;
  code: "MFA_ENROLLMENT_REQUIRED" | "MFA_STEP_UP_REQUIRED";
};

export type MfaGuardedResult<T> =
  | { ok: true; data: T }
  | MfaGuardFailure;

export function getMfaGuardFailure(result: {
  allowed: boolean;
  requiresEnrollment?: boolean;
}): MfaGuardFailure | null {
  if (result.allowed) return null;
  return {
    ok: false,
    code: result.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED",
  };
}
