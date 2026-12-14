import { Field, FieldLabel } from '@ui-sdk/react/field'
import { HugeiconsIcon } from '@hugeicons/react'
import { Logout02Icon, UserIcon } from '@hugeicons/core-free-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { GlassActionButton, GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'
import { ProfileLinksDialog, type ProfileLinks } from '@/components/ProfileLinksDialog'
import { DESIGNATION_OTHER_MAX, DESIGNATIONS } from '@/lib/professionalProfile'
import type { Discipline, DraftTone, FreelancerProfile, TypicalClient } from '@/types/brief'

interface AuthOnboardingProps {
  initialProfile: FreelancerProfile
  /**
   * Persists the onboarding answers (PATCH /api/profile). Rejects on failure. With
   * `complete: false` the answers are saved but onboarding stays open (the final profile-links
   * popup finishes it).
   */
  onSaveOnboarding: (profile: FreelancerProfile, options: { complete: boolean }) => Promise<void>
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

const DESIGNATION_OPTIONS = DESIGNATIONS.map((d) => ({ value: d, label: d }))

const SWEEP_TO_WORKSPACE = ['#eef5f4', '#cde6e8', '#eff2e1', '#ffffff']

/** Onboarding questions for a signed-in user who has not answered them yet. */
export function AuthOnboarding({
  initialProfile,
  onSaveOnboarding,
  onComplete,
  onSignOut,
}: AuthOnboardingProps) {
  const [name, setName] = useState(initialProfile.name || '')
  const [studioName, setStudioName] = useState(initialProfile.studioName || '')

  const [discipline, setDiscipline] = useState<Discipline>(initialProfile.discipline)
  const [services, setServices] = useState<string[]>(initialProfile.services)
  const [typicalClient, setTypicalClient] = useState<TypicalClient>(initialProfile.typicalClient)
  const [tone, setTone] = useState<DraftTone>(initialProfile.tone)
  const [designation, setDesignation] = useState(initialProfile.designation)
  const [designationOther, setDesignationOther] = useState(initialProfile.designationOther)
  const [showErrors, setShowErrors] = useState(false)
  const [linksOpen, setLinksOpen] = useState(false)

  const designationError = !designation
    ? 'Select your designation.'
    : designation === 'Other' && !designationOther.trim()
      ? 'Enter your designation.'
      : null

  const toggleService = (service: string, checked: boolean) => {
    setServices((prev) =>
      checked ? (prev.includes(service) ? prev : [...prev, service]) : prev.filter((s) => s !== service),
    )
  }

  const buildProfile = (links: ProfileLinks = initialProfile): FreelancerProfile => ({
    name: name.trim(),
    email: initialProfile.email,
    studioName: studioName.trim() || name.trim(),
    discipline,
    services: services.length ? services : ['Marketing Websites'],
    typicalClient,
    tone,
    designation,
    designationOther: designation === 'Other' ? designationOther.trim() : '',
    fiverrUrl: links.fiverrUrl,
    upworkUrl: links.upworkUrl,
    onboarded: true,
  })

  return (
    /* Light-theme onboarding over a soft teal photographic gradient */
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

              {/* Designation (custom text when "Other") */}
              <div className="flex flex-col gap-3">
                <GlassSelect
                  label="Your designation"
                  placeholder="Select your designation"
                  className="w-full"
                  listClassName="max-h-[11.25rem]"
                  value={designation || null}
                  onValueChange={(val) => setDesignation(val ?? '')}
                  options={DESIGNATION_OPTIONS}
                />
                {designation === 'Other' && (
                  <Field name="designationOther" className="relative">
                    <FieldLabel className="mb-1.5 block text-xs font-medium text-neutral-800">
                      Your designation
                    </FieldLabel>
                    <GlassInput
                      size="lg"
                      tint={0.88}
                      blur={8}
                      optics={AUTH_INPUT_OPTICS}
                      required
                      maxLength={DESIGNATION_OTHER_MAX}
                      placeholder="e.g. Motion Designer"
                      value={designationOther}
                      onValueChange={(v) => setDesignationOther(String(v))}
                      className="w-full"
                    />
                  </Field>
                )}
                {showErrors && designationError && (
                  <p role="alert" className="pl-1 text-xs font-medium text-rose-600">
                    {designationError}
                  </p>
                )}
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
                  aria-label="Continue"
                  size="lg"
                  material="tinted"
                  className="bg-neutral-950 text-white"
                  pendingLabel="Saving"
                  errorLabel="Try again"
                  resetKey={linksOpen}
                  onAction={async () => {
                    setShowErrors(true)
                    if (!name.trim()) throw new Error('Enter your name to continue.')
                    if (designationError) throw new Error(designationError)
                    // Keep the answers (so a refresh does not lose them), but leave onboarding
                    // open until the final profile-links step is saved or skipped.
                    await onSaveOnboarding(buildProfile(), { complete: false })
                    setLinksOpen(true)
                  }}
                  onActionError={(error) =>
                    toast.error(error instanceof Error ? error.message : 'Could not save your profile')
                  }
                >
                  Continue
                </GlassActionButton>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <ProfileLinksDialog
        open={linksOpen}
        onDismiss={() => setLinksOpen(false)}
        initial={{ fiverrUrl: initialProfile.fiverrUrl, upworkUrl: initialProfile.upworkUrl }}
        onFinish={(links) => onSaveOnboarding(buildProfile(links), { complete: true })}
        onDone={(links) => onComplete(buildProfile(links), { source: 'signup' })}
        sweepColors={SWEEP_TO_WORKSPACE}
      />
    </div>
  )
}
