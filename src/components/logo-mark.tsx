import { useId } from 'react'

/**
 * The brand mark in the public header — a briefcase (job-related, not a
 * generic "sparkle") with a 3-stop gradient stroke, orange → rose → violet.
 * Same gradient already used for hero headlines
 * (`from-orange-300 via-rose-300 to-violet-300`) and the hero's blurred
 * background blobs, so the logo reads as part of the same colour system
 * rather than a one-off.
 *
 * `useId()` scopes the gradient's id so two instances on one page (e.g. a
 * future admin/seeker header reusing this) never collide.
 */
export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId()

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="50%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="7"
        width="20"
        height="13"
        rx="2"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 13h20"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
