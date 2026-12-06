import { ClientApp } from '../client-app'

// /auth/callback sends first-time users here; the app shows the onboarding questions
// while profiles.onboarding_completed is false, then moves to /.
export default function OnboardingPage() {
  return <ClientApp />
}
