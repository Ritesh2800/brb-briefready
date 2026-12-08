import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons'
import { motion } from 'motion/react'
import { useState } from 'react'

import { AccountSettings, type AccountInfo } from '@/components/AccountSettings'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import type { Discipline, DraftTone, FreelancerProfile, TypicalClient } from '@/types/brief'

interface ProfileViewProps {
  profile: FreelancerProfile
  /** Persists the profile; resolves to true when saved. */
  onSave: (next: FreelancerProfile) => Promise<boolean>
  onBack: () => void
  account: AccountInfo
  /** Called after the account was deleted. */
  onAccountDeleted: () => void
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

export function ProfileView({ profile, onSave, onBack, account, onAccountDeleted }: ProfileViewProps) {
  const [draft, setDraft] = useState<FreelancerProfile>(profile)
  const [saving, setSaving] = useState(false)

  const toggleService = (service: string, checked: boolean) => {
    setDraft((prev) => ({
      ...prev,
      services: checked
        ? prev.services.includes(service)
          ? prev.services
          : [...prev.services, service]
        : prev.services.filter((s) => s !== service),
    }))
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
      className="mx-auto w-full max-w-3xl px-4 pt-24 pb-16 sm:px-8"
    >
      <div className="mb-6 flex items-center justify-between gap-3">
        <GlassButton
          size="md"
          icon={<HugeiconsIcon icon={ArrowLeft02Icon} />}
          iconPosition="start"
          onClick={onBack}
        >
          Back to Workspace
        </GlassButton>
        <span className="font-mono text-xs text-neutral-400 dark:text-neutral-500">
          Freelancer Context
        </span>
      </div>

      <div className="br-card-shadow rounded-[28px] border border-black/[0.07] bg-white p-6 sm:p-8 dark:border-white/10 dark:bg-[#0d0e10]">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
          Your Freelance Profile & Draft Defaults
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Used to calibrate question tone and identify scope gaps across every project brief.
        </p>

        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                className="h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/70 px-4 text-sm text-neutral-900 outline-none focus:bg-white focus:ring-2 focus:ring-[#3291FF] dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:bg-white/[0.08]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Studio
              </label>
              <input
                type="text"
                value={draft.studioName}
                onChange={(e) => setDraft((p) => ({ ...p, studioName: e.target.value }))}
                className="h-11 w-full rounded-2xl border border-black/[0.08] bg-neutral-50/70 px-4 text-sm text-neutral-900 outline-none focus:bg-white focus:ring-2 focus:ring-[#3291FF] dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:bg-white/[0.08]"
              />
            </div>
          </div>

          <GlassSelect
            label="Primary Discipline"
            className="w-full"
            value={draft.discipline}
            onValueChange={(v) => v && setDraft((p) => ({ ...p, discipline: v as Discipline }))}
            options={DISCIPLINES}
          />

          <div>
            <p className="mb-2.5 text-sm font-medium text-neutral-900 dark:text-neutral-100">
              Services Offered
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SERVICES_POOL.map((s) => (
                <div
                  key={s}
                  className="rounded-2xl border border-black/[0.06] bg-neutral-50/60 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <Checkbox
                    size="sm"
                    label={s}
                    checked={draft.services.includes(s)}
                    onChange={(c) => toggleService(s, c)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <p className="mb-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Typical Clients
              </p>
              <GlassTabs
                aria-label="Typical clients"
                size="sm"
                value={draft.typicalClient}
                onValueChange={(v) => setDraft((p) => ({ ...p, typicalClient: v as TypicalClient }))}
                options={[
                  { value: 'Startups', label: 'Startups' },
                  { value: 'Agencies', label: 'Agencies' },
                  { value: 'SMBs', label: 'SMBs' },
                  { value: 'Enterprise', label: 'Enterprise' },
                ]}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Draft Tone
              </p>
              <GlassTabs
                aria-label="Draft tone"
                size="sm"
                value={draft.tone}
                onValueChange={(v) => setDraft((p) => ({ ...p, tone: v as DraftTone }))}
                options={[
                  { value: 'Warm', label: 'Warm' },
                  { value: 'Concise', label: 'Concise' },
                  { value: 'Consultative', label: 'Consultative' },
                ]}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
            <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
              Applies to new analyses and re-audits. Briefs already reviewed keep their questions until you re-audit them.
            </p>
            <GlassButton
              size="lg"
              material="tinted"
              className="bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
              icon={<HugeiconsIcon icon={CheckmarkCircle02Icon} />}
              iconPosition="start"
              disabled={saving}
              onClick={async () => {
                setSaving(true)
                const ok = await onSave(draft)
                setSaving(false)
                if (ok) onBack()
              }}
            >
              {saving ? 'Saving…' : 'Save Preferences'}
            </GlassButton>
          </div>
        </div>
      </div>

      <AccountSettings account={account} onDeleted={onAccountDeleted} />
    </motion.div>
  )
}
