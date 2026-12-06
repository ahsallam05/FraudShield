// Shield mark used in the navigation and the home-page hero. Decorative by
// default; the surrounding link or heading supplies the accessible name.
export default function Logo({ className = 'h-9 w-9' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M16 2.5 27 6.3v8.6c0 7-4.6 12.3-11 14.6C9.6 27.2 5 21.9 5 14.9V6.3L16 2.5Z"
        fill="var(--brand-600, #216a8b)"
      />
      <path
        d="m10.9 15.7 3.5 3.5 6.9-7.1"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
