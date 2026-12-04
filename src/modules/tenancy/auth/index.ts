/**
 * tenancy/auth — tok-scan login (replaces Payload's generic admin login for owners and staff).
 *
 *   login/     page · form · schema · actions · aside   (same layout as every onboarding step)
 *   google/    "Continue with Google" (OpenID Connect)
 *   server/    session cookie + current user
 *   routes.ts  URLs  ·  errors.ts  error codes  ·  content/  en · km · zh (`auth` namespace)
 */
export { finishGoogleSignIn, startGoogleSignIn } from './google/routes'
export { LoginPage, loginMetadata } from './login/page'
export {
     ForgotPasswordPage,
     forgotPasswordMetadata,
     ResetPasswordPage,
     resetPasswordMetadata,
} from './password-reset/page'
export { LogoutButton } from './logout/logout-button'
export { authRoutes } from './routes'
export { getCurrentUser } from './server/current-user'
export {
     endDeviceRows,
     endStaffDevice,
     signInStaff,
     signOutStaff,
     startStaffDevice,
     type StaffDevice,
} from './server/device'
export { clearAuthCookie, endSession, setAuthCookie } from './server/session'
export type { LoginErrorCode } from './errors'
export type { GoogleErrorCode } from './google/config'
