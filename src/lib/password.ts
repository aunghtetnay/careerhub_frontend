import { z } from 'zod'

/**
 * Mirror of the API's `IsStrongPassword`. Kept in one place so the two
 * cannot drift into disagreeing — a client that accepts what the server
 * refuses turns a clear field error into an unexplained 400 after submit.
 *
 * The API is still the enforcement; this only moves the message to where it
 * can be read while typing. Sign-in deliberately does **not** use it: the
 * rules arrived after people already had passwords, and applying them at
 * sign-in would lock those people out.
 */
export const strongPassword = () =>
  z
    .string()
    .min(10, 'At least 10 characters')
    .max(128, 'Too long')
    .regex(/[a-z]/, 'Needs a lowercase letter')
    .regex(/[A-Z]/, 'Needs an uppercase letter')
    .regex(/[0-9]/, 'Needs a number')
    .refine((value) => !value.includes('assword'), 'Choose a less predictable password')

/** The rules, for showing as a hint under the field rather than only as an
 * error after someone has already got it wrong. */
export const PASSWORD_HINT =
  'At least 10 characters, with an uppercase letter, a lowercase letter, and a number.'
