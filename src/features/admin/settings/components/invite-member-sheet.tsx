import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { UserPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SectionField } from '@/components/section-card'
import { ApiError } from '@/lib/api-client'
import { TEAM_ROLES, useInviteTeamMember } from '../team-api'

const inviteMemberSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  email: z.string().trim().min(1, 'Enter an email').email('Enter a valid email'),
  staffRole: z.enum(TEAM_ROLES, { message: 'Select a role' }),
})

type InviteMemberValues = z.infer<typeof inviteMemberSchema>

const defaultValues: InviteMemberValues = {
  name: '',
  email: '',
  staffRole: 'Interviewer',
}

type InviteMemberSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Three fields — the drawer treatment, same weight class as `AddCandidateSheet`
 * and `AddHireSheet`. The invited row lands `Invited`/`Never active`, matching
 * every other seed row in that status. There's no email system to actually
 * send an invite through — see `UsersService.invite`'s own note — so the
 * account genuinely can't be logged into yet, same as before this was real.
 */
export function InviteMemberSheet({
  open,
  onOpenChange,
}: InviteMemberSheetProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inviteMember = useInviteTeamMember()

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues,
  })

  function onSubmit(values: InviteMemberValues) {
    setSubmitError(null)
    inviteMember.mutate(values, {
      onSuccess: () => {
        reset(defaultValues)
        onOpenChange(false)
      },
      onError: (error) =>
        setSubmitError(
          error instanceof ApiError ? error.message : "Couldn't send this invite. Try again.",
        ),
    })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset(defaultValues)
          setSubmitError(null)
        }
        onOpenChange(next)
      }}
    >
      <SheetContent className="gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Invite member</SheetTitle>
          <SheetDescription>
            They'll show up as Invited until they sign in for the first time.
          </SheetDescription>
        </SheetHeader>

        <form
          id="invite-member-form"
          noValidate
          className="flex flex-col gap-4 overflow-y-auto p-4"
          onSubmit={handleSubmit(onSubmit)}
        >
          <SectionField
            htmlFor="invite-name"
            label="Name"
            error={errors.name?.message}
          >
            <Input
              id="invite-name"
              className="text-[13px]"
              aria-invalid={!!errors.name}
              {...register('name')}
            />
          </SectionField>

          <SectionField
            htmlFor="invite-email"
            label="Email"
            error={errors.email?.message}
          >
            <Input
              id="invite-email"
              type="email"
              className="text-[13px]"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </SectionField>

          <SectionField
            htmlFor="invite-role"
            label="Role"
            hint="Sets what they can see and do once they sign in."
            error={errors.staffRole?.message}
          >
            <Controller
              control={control}
              name="staffRole"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="invite-role"
                    className="w-full text-[13px]"
                    aria-invalid={!!errors.staffRole}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEAM_ROLES.map((role) => (
                      <SelectItem key={role} value={role} className="text-[13px]">
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </SectionField>
        </form>

        <SheetFooter className="border-t">
          {submitError && (
            <p className="text-[11px] text-destructive">{submitError}</p>
          )}
          <Button
            type="submit"
            form="invite-member-form"
            size="sm"
            className="text-[13px]"
            disabled={inviteMember.isPending}
          >
            <UserPlus />
            Send invite
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
