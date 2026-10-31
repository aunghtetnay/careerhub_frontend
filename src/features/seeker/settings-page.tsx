import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { PageHeader } from '@/components/page-header'
import { SectionCard, SectionField } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { useAuth } from '@/lib/auth-context'
import { useMySettings, useUpdateSettings } from './data/preferences'
import { PASSWORD_HINT, strongPassword } from '@/lib/password'

/**
 * Portal settings: the account at a glance, email notifications, and
 * password change. Profile fields and job preferences have their own pages
 * (linked from the account menu); this is the "how my account behaves"
 * page, not "what recruiters see".
 */
export function SeekerSettingsPage() {
  const { user } = useAuth()

  return (
    <>
      <PageHeader title="Settings" description="Notifications, sign-in, and your account." />
      <div className="flex flex-col gap-4">
        <SectionCard
          title="Account"
          action={
            <Button asChild variant="outline" size="sm" className="text-[13px]">
              <Link to="/portal/profile">Edit profile</Link>
            </Button>
          }
        >
          <dl className="grid gap-4 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] text-muted-foreground">Name</dt>
              <dd className="pt-0.5 font-medium">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Email</dt>
              <dd className="truncate pt-0.5 font-medium">{user?.email}</dd>
            </div>
          </dl>
        </SectionCard>

        <NotificationsCard />
        <PasswordCard />
      </div>
    </>
  )
}

function NotificationsCard() {
  const { data, isLoading, isError } = useMySettings()
  const updateSettings = useUpdateSettings()

  return (
    <SectionCard
      title="Notifications"
      description="Updates on your applications, interviews, and offers always appear under the bell in your portal."
    >
      {isLoading ? (
        <Skeleton className="h-10 w-full" />
      ) : isError || !data ? (
        <p className="text-[13px] text-destructive">Couldn't load your settings. Try reloading.</p>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <label htmlFor="email-notifications" className="min-w-0 cursor-pointer">
            <span className="block text-[13px] font-medium">Also email me</span>
            <span className="block text-[12px] text-muted-foreground">
              A copy of each update, sent to your account email. Turn off to get
              in-portal updates only.
            </span>
            {updateSettings.isError && (
              <span className="block pt-1 text-[12px] text-destructive">
                Couldn't save that change. Try again.
              </span>
            )}
          </label>
          <Switch
            id="email-notifications"
            checked={data.emailNotifications}
            disabled={updateSettings.isPending}
            onCheckedChange={(checked) => updateSettings.mutate({ emailNotifications: checked })}
          />
        </div>
      )}
    </SectionCard>
  )
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: strongPassword(),
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: "Passwords don't match",
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from your current one',
  })

type PasswordValues = z.infer<typeof passwordSchema>

function PasswordCard() {
  const { changePassword } = useAuth()
  const [done, setDone] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  async function onSubmit(values: PasswordValues) {
    setSubmitError(null)
    try {
      await changePassword(values.currentPassword, values.newPassword)
      reset()
      setDone(true)
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : "Couldn't change your password. Try again.",
      )
    }
  }

  return (
    <SectionCard
      title="Password"
      description="Changing it signs you out everywhere else. You stay signed in here."
      footer={
        <>
          {submitError && <span className="mr-auto text-[13px] text-destructive">{submitError}</span>}
          {!submitError && done && (
            <span className="mr-auto flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Check aria-hidden className="size-3.5 text-emerald-600" />
              Password changed. Other devices have been signed out.
            </span>
          )}
          <Button
            type="submit"
            form="change-password-form"
            size="sm"
            className="text-[13px]"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Updating…' : 'Update password'}
          </Button>
        </>
      }
    >
      <form
        id="change-password-form"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => setDone(false)}
        className="grid gap-4 sm:grid-cols-3"
      >
        <SectionField htmlFor="current-password" label="Current password" error={errors.currentPassword?.message}>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            className="text-[13px]"
            aria-invalid={!!errors.currentPassword}
            {...register('currentPassword')}
          />
        </SectionField>
        <SectionField
          htmlFor="new-password"
          label="New password"
          error={errors.newPassword?.message}
          hint={errors.newPassword ? undefined : PASSWORD_HINT}
        >
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            className="text-[13px]"
            aria-invalid={!!errors.newPassword}
            {...register('newPassword')}
          />
        </SectionField>
        <SectionField
          htmlFor="confirm-password"
          label="Confirm new password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            className="text-[13px]"
            aria-invalid={!!errors.confirmPassword}
            {...register('confirmPassword')}
          />
        </SectionField>
      </form>
    </SectionCard>
  )
}
