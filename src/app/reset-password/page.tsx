import { ClientApp } from '../client-app'

// Password-reset links land here (via /auth/callback, which signs the user in first);
// the app shows the "choose a new password" screen, then the workspace.
export default function ResetPasswordPage() {
  return <ClientApp />
}
