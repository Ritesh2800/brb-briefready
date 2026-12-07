import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft02Icon,
  LockPasswordIcon,
  Mail01Icon,
  SparklesIcon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent } from 'react'

import authBgUrl from '@/assets/auth-bg.jpg'
import { GlassActionButton, GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import type { Discipline, DraftTone, FreelancerProfile, TypicalClient } from '@/types/brief'

interface AuthOnboardingProps {
  initialProfile: FreelancerProfile
  onComplete: (
    profile: FreelancerProfile,
    meta?: { source: 'signup' | 'login' | 'demo' },
  ) => void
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

export function AuthOnboarding({ initialProfile, onComplete }: AuthOnboardingProps) {
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup')
  const [step, setStep] = useState<'auth' | 'onboarding'>('auth')

  const [name, setName] = useState(initialProfile.name || '')
  const [email, setEmail] = useState(initialProfile.email || '')
  const [password, setPassword] = useState('')
  const [studioName, setStudioName] = useState(initialProfile.studioName || '')

  const [discipline, setDiscipline] = useState<Discipline>(initialProfile.discipline)
  const [services, setServices] = useState<string[]>(initialProfile.services)
  const [typicalClient, setTypicalClient] = useState<TypicalClient>(initialProfile.typicalClient)
  const [tone, setTone] = useState<DraftTone>(initialProfile.tone)

  const handleAuthSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!e.currentTarget.checkValidity()) return
    if (authMode === 'login') {
      onComplete(
        {
          ...initialProfile,
          name: name.trim() || 'Alex Rivera',
          email: email.trim() || 'alex@riverastudio.co',
          studioName: studioName.trim() || 'Rivera Studio',
          onboarded: true,
        },
        { source: 'login' },
      )
      return
    }
    setStep('onboarding')
  }

  const toggleService = (service: string, checked: boolean) => {
    setServices((prev) =>
      checked ? (prev.includes(service) ? prev : [...prev, service]) : prev.filter((s) => s !== service),
    )
  }

  const handleQuickDemo = () => {
    onComplete(
      {
        name: 'Alex Rivera',
        email: 'alex@riverastudio.co',
        studioName: 'Rivera Digital',
        discipline: 'Product & UI/UX Design',
        services: ['Marketing Websites', 'Web / SaaS UI', 'Design Systems'],
        typicalClient: 'Startups',
        tone: 'Consultative',
        onboarded: true,
      },
      { source: 'demo' },
    )
  }

  const waitShort = () => new Promise<void>((resolve) => setTimeout(resolve, 420))

  return (
    /* Light-theme Login/Signup/Onboarding over natural balanced Image 7 gradient */
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1e5e74] px-3 pt-20 pb-12 text-neutral-950 sm:px-4">
      {/* Original Image 7 gradient richness — slightly lightened for crisp Light Theme feel without washing out teal */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={authBgUrl}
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

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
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

                <GlassButton size="md" type="button" onClick={handleQuickDemo}>
                  Quick demo entry
                </GlassButton>
              </div>

              <form onSubmit={handleAuthSubmit} noValidate className="mt-6 flex flex-col gap-4.5">
                {authMode === 'signup' && (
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
                )}

                <Field name="email" className="relative">
                  <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">
                    Work email
                  </FieldLabel>
                  <GlassInput
                    size="lg"
                    tint={0.88}
                    blur={8}
                    optics={AUTH_INPUT_OPTICS}
                    type="email"
                    required
                    placeholder="alex@studio.co"
                    value={email}
                    onValueChange={(v) => setEmail(String(v))}
                    start={<HugeiconsIcon icon={Mail01Icon} />}
                    className="w-full"
                  />
                  <GlassInputError match="valueMissing">Enter your email address.</GlassInputError>
                  <GlassInputError match="typeMismatch">Enter a valid email address.</GlassInputError>
                </Field>

                <Field name="password" className="relative">
                  <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">
                    Password
                  </FieldLabel>
                  <GlassInput
                    size="lg"
                    tint={0.88}
                    blur={8}
                    optics={AUTH_INPUT_OPTICS}
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onValueChange={(v) => setPassword(String(v))}
                    start={<HugeiconsIcon icon={LockPasswordIcon} />}
                    className="w-full"
                  />
                  <GlassInputError match="valueMissing">Enter a password.</GlassInputError>
                </Field>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-neutral-600">
                    {authMode === 'signup'
                      ? 'Next: 3 quick questions to tailor your AI draft tone.'
                      : 'Frontend prototype — no backend required.'}
                  </p>
                  <GlassButton
                    type="submit"
                    size="lg"
                    material="tinted"
                    className="bg-neutral-950 text-white"
                  >
                    {authMode === 'signup' ? 'Continue to setup' : 'Log in'}
                  </GlassButton>
                </div>
              </form>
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
                  icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
                  iconPosition="start"
                  onClick={() => setStep('auth')}
                >
                  Back
                </GlassButton>
                <span className="font-mono text-xs text-neutral-600">Onboarding · 1 of 1</span>
              </div>

              <h2 className="mt-5 text-2xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-3xl">
                Tell Clarifi how you work.
              </h2>
              <p className="mt-1.5 text-sm text-neutral-700">
                This calibrates which missing client details we flag first and how your follow-up message sounds.
              </p>

              <div className="mt-6 flex flex-col gap-6">
                <GlassSelect
                  label="1. Primary discipline"
                  className="w-full"
                  value={discipline}
                  onValueChange={(val) => val && setDiscipline(val as Discipline)}
                  options={DISCIPLINES}
                />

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

                <div className="mt-2 flex items-center justify-end gap-3 border-t border-black/[0.06] pt-5">
                  <GlassActionButton
                    aria-label="Enter Clarifi"
                    size="lg"
                    material="tinted"
                    className="bg-neutral-950 text-white"
                    pendingLabel="Calibrating"
                    successLabel="Ready"
                    onAction={waitShort}
                    sweep={{
                      from: 'center',
                      colors: SWEEP_TO_WORKSPACE,
                      change: () => {
                        onComplete(
                          {
                            name: name.trim() || 'Alex Rivera',
                            email: email.trim() || 'alex@studio.co',
                            studioName: studioName.trim() || name.trim() || 'Freelance Studio',
                            discipline,
                            services: services.length ? services : ['Marketing Websites'],
                            typicalClient,
                            tone,
                            onboarded: true,
                          },
                          { source: 'signup' },
                        )
                      },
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
