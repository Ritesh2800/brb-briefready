import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  GithubIcon,
  GoogleIcon,
  Logout02Icon,
  SparklesIcon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { GlassActionButton, GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'
import { loginUrl, type OAuthProvider } from '@/lib/authApi'
import type { Discipline, DraftTone, FreelancerProfile, TypicalClient } from '@/types/brief'

interface AuthOnboardingProps {
  /** 'auth' = signed out (show Google / GitHub sign-in); 'onboarding' = signed in, questions not answered yet. */
  step: 'auth' | 'onboarding'
  initialProfile: FreelancerProfile
  /** Persists the onboarding answers (PATCH /api/profile). Rejects on failure. */
  onSaveOnboarding: (profile: FreelancerProfile) => Promise<void>
  /** Called after a successful save, inside the page sweep. */
  onComplete: (profile: FreelancerProfile, meta?: { source: 'signup' | 'login' }) => void
  onSignOut: () => void
}

const DISCIPLINES: { value: Discipline; label: string }[] = [
  { value: 'Product & UI/UX Design', label: 'Product & UI/UX Design' },
  { value: 'Full-Stack Web Development', label: 'Full-Stack Web Development' },
  { value: 'Brand Identity & Visual Design', label: 'Brand Identity & Visual Design' },
  { value: 'No-Code / Webflow & Framer', label: 'No-Code / Webflow & Framer' },
  { value: 'Copywriting & Content Strategy', label: 'Copywriting & Content Strategy' },
]

const SERVICES_POOL = [
  'Marketing Websites',
  'Web / SaaS UI',
  'Mobile Apps',
  'Brand Identity',
  'Design Systems',
  'Shopify / E-commerce',
  'Landing Pages',
  'UX Audits',
]

const AUTH_INPUT_OPTICS = {
  borderColor: '#0f172a',
  borderAlpha: 0.14,
  borderWidth: 0.9,
  shadow: 0.16,
  shadowSoftness: 14,
  shadowOffset: 6,
}

const SWEEP_TO_WORKSPACE = ['#eef5f4', '#cde6e8', '#eff2e1', '#ffffff']

export function AuthOnboarding({
  step,
  initialProfile,
  onSaveOnboarding,
  onComplete,
  onSignOut,
}: AuthOnboardingProps) {
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup')
  const [redirecting, setRedirecting] = useState<OAuthProvider | null>(null)

  const [name, setName] = useState(initialProfile.name || '')
  const [studioName, setStudioName] = useState(initialProfile.studioName || '')

  const [discipline, setDiscipline] = useState<Discipline>(initialProfile.discipline)
  const [services, setServices] = useState<string[]>(initialProfile.services)
  const [typicalClient, setTypicalClient] = useState<TypicalClient>(initialProfile.typicalClient)
  const [tone, setTone] = useState<DraftTone>(initialProfile.tone)

  const startOAuth = (provider: OAuthProvider) => {
    setRedirecting(provider)
    window.location.assign(loginUrl(provider, '/'))
  }

  const toggleService = (service: string, checked: boolean) => {
    setServices((prev) =>
      checked ? (prev.includes(service) ? prev : [...prev, service]) : prev.filter((s) => s !== service),
    )
  }

  const buildProfile = (): FreelancerProfile => ({
    name: name.trim(),
    email: initialProfile.email,
    studioName: studioName.trim() || name.trim(),
    discipline,
    services: services.length ? services : ['Marketing Websites'],
    typicalClient,
    tone,
    onboarded: true,
  })

  return (
    /* Light-theme Login/Signup/Onboarding over a soft teal photographic gradient */
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1e5e74] px-3 pt-20 pb-12 text-neutral-950 sm:px-4">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative, blurred full-bleed backdrop */}
        <img
          src="/auth-bg.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover object-center opacity-95 blur-[10px] brightness-[1.08] saturate-[1.06]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 45%, rgba(255, 255, 250, 0.14), rgba(14, 52, 68, 0.24) 90%)',
          }}
        />
      </div>

      {/* Fast translucent CSS frosted container so nested Liquid Glass inputs pop clearly without WebGL lag */}
      <div className="relative z-10 w-full max-w-[548px]">
        <AnimatePresence mode="wait">
          {step === 'auth' ? (
            <motion.div
              key="auth-stage"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
              className="w-full rounded-[32px] border border-white/55 bg-white/36 px-5 py-6 shadow-[0_24px_64px_-24px_rgba(8,32,44,0.3)] backdrop-blur-md sm:p-8"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-3 py-1 font-mono text-[11px] font-medium text-neutral-700 backdrop-blur-sm">
                  <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
                  Clarifi · Freelancer Intake
                </span>
                <h1 className="mt-3.5 text-3xl font-semibold tracking-[-0.03em] text-neutral-950 sm:text-4xl">
                  {authMode === 'signup' ? 'Create your brief studio.' : 'Welcome back.'}
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
                  Turn vague client messages into verified briefs, checklists, and clear follow-up questions.
                </p>
              </div>

              <div className="mt-6">
                <GlassTabs
                  aria-label="Authentication mode"
                  size="md"
                  value={authMode}
                  onValueChange={(v) => setAuthMode(v as 'signup' | 'login')}
                  options={[
                    { value: 'signup', label: 'Sign up' },
                    { value: 'login', label: 'Log in' },
                  ]}
                />
              </div>

              <div className="mt-7 flex flex-col gap-3">
                <GlassButton
                  type="button"
                  size="lg"
                  material="tinted"
                  className="w-full bg-neutral-950 text-white"
                  icon={<HugeiconsIcon icon={GoogleIcon} />}
                  iconPosition="start"
                  disabled={redirecting !== null}
                  onClick={() => startOAuth('google')}
                >
                  {redirecting === 'google'
                    ? 'Redirecting to Google…'
                    : `${authMode === 'signup' ? 'Sign up' : 'Log in'} with Google`}
                </GlassButton>
                <GlassButton
                  type="button"
                  size="lg"
                  className="w-full"
                  icon={<HugeiconsIcon icon={GithubIcon} />}
                  iconPosition="start"
                  disabled={redirecting !== null}
                  onClick={() => startOAuth('github')}
                >
                  {redirecting === 'github'
                    ? 'Redirecting to GitHub…'
                    : `${authMode === 'signup' ? 'Sign up' : 'Log in'} with GitHub`}
                </GlassButton>
              </div>

              <p className="mt-5 text-xs leading-relaxed text-neutral-600">
                {authMode === 'signup'
                  ? 'New here? After signing in you will answer 4 quick questions to tailor your briefs.'
                  : 'Signing in with the same provider brings back your saved profile.'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="onboarding-stage"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
              className="w-full rounded-[32px] border border-white/55 bg-white/36 px-5 py-6 shadow-[0_24px_64px_-24px_rgba(8,32,44,0.3)] backdrop-blur-md sm:p-8"
            >
              <div className="flex items-center justify-between gap-3">
                <GlassButton
                  size="sm"
                  icon={<HugeiconsIcon icon={Logout02Icon} />}
                  iconPosition="start"
                  onClick={onSignOut}
                >
                  Use another account
                </GlassButton>
                <span className="font-mono text-xs text-neutral-600">Onboarding · 1 of 1</span>
              </div>

              <h2 className="mt-5 text-2xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-3xl">
                Tell Clarifi how you work.
              </h2>
              <p className="mt-1.5 text-sm text-neutral-700">
                This calibrates which missing client details we flag first and how your follow-up message sounds.
              </p>

              {initialProfile.email && (
                <p className="mt-3 font-mono text-xs text-neutral-600">Signed in as {initialProfile.email}</p>
              )}

              <div className="mt-6 flex flex-col gap-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field name="name" className="relative">
                    <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">
                      Your name
                    </FieldLabel>
                    <GlassInput
                      size="lg"
                      tint={0.88}
                      blur={8}
                      optics={AUTH_INPUT_OPTICS}
                      required
                      placeholder="Alex Rivera"
                      value={name}
                      onValueChange={(v) => setName(String(v))}
                      start={<HugeiconsIcon icon={UserIcon} />}
                      className="w-full"
                    />
                    <GlassInputError match="valueMissing">Enter your name.</GlassInputError>
                  </Field>

                  <Field name="studio" className="relative">
                    <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">
                      Studio / Brand (optional)
                    </FieldLabel>
                    <GlassInput
                      size="lg"
                      tint={0.88}
                      blur={8}
                      optics={AUTH_INPUT_OPTICS}
                      placeholder="Rivera Studio"
                      value={studioName}
                      onValueChange={(v) => setStudioName(String(v))}
                      className="w-full"
                    />
                  </Field>
                </div>

                {/* 1. Primary Discipline */}
                <GlassSelect
                  label="1. Primary discipline"
                  className="w-full"
                  value={discipline}
                  onValueChange={(val) => val && setDiscipline(val as Discipline)}
                  options={DISCIPLINES}
                />

                {/* 2. Typical Services */}
                <div>
                  <p className="mb-2.5 text-sm font-medium text-neutral-900">
                    2. Services you typically deliver
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {SERVICES_POOL.map((service) => (
                      <div
                        key={service}
                        className="rounded-2xl border border-black/[0.06] bg-white/80 px-3.5 py-2.5 backdrop-blur-sm"
                      >
                        <Checkbox
                          theme="light"
                          size="sm"
                          color="#0f172a"
                          label={service}
                          checked={services.includes(service)}
                          onChange={(checked) => toggleService(service, checked)}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Typical clients & tone */}
                <div className="flex flex-col gap-5">
                  <div>
                    <p className="mb-2 text-sm font-medium text-neutral-900">3. Typical clients</p>
                    <GlassTabs
                      aria-label="Typical clients"
                      size="sm"
                      value={typicalClient}
                      onValueChange={(v) => setTypicalClient(v as TypicalClient)}
                      options={[
                        { value: 'Startups', label: 'Startups' },
                        { value: 'Agencies', label: 'Agencies' },
                        { value: 'SMBs', label: 'SMBs' },
                        { value: 'Enterprise', label: 'Enterprise' },
                      ]}
                    />
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-medium text-neutral-900">4. Question tone</p>
                    <GlassTabs
                      aria-label="Draft question tone"
                      size="sm"
                      value={tone}
                      onValueChange={(v) => setTone(v as DraftTone)}
                      options={[
                        { value: 'Warm', label: 'Warm' },
                        { value: 'Concise', label: 'Concise' },
                        { value: 'Consultative', label: 'Consultative' },
                      ]}
                    />
                  </div>
                </div>

                {/* Enter workspace with GlassActionButton + sweepPage */}
                <div className="mt-2 flex items-center justify-end gap-3 border-t border-black/[0.06] pt-5">
                  <GlassActionButton
                    aria-label="Enter Clarifi"
                    size="lg"
                    material="tinted"
                    className="bg-neutral-950 text-white"
                    pendingLabel="Saving"
                    successLabel="Ready"
                    errorLabel="Try again"
                    onAction={async () => {
                      if (!name.trim()) throw new Error('Enter your name to continue.')
                      await onSaveOnboarding(buildProfile())
                    }}
                    onActionError={(error) =>
                      toast.error(error instanceof Error ? error.message : 'Could not save your profile')
                    }
                    sweep={{
                      from: 'center',
                      colors: SWEEP_TO_WORKSPACE,
                      change: () => onComplete(buildProfile(), { source: 'signup' }),
                    }}
                  >
                    Enter Clarifi
                  </GlassActionButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
