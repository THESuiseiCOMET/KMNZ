import { useId } from 'react'

export default function NavChalkRing() {
  const chalkFilterId = useId()
  return <span className="nav-chalk-ring" aria-hidden="true">
    <svg viewBox="0 0 100 44" preserveAspectRatio="none" focusable="false">
      <defs>
        <filter id={chalkFilterId} x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="17" result="chalk-noise" />
          <feColorMatrix in="chalk-noise" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1 0 0 0 .25" result="chalk-grain" />
          <feComposite in="SourceGraphic" in2="chalk-grain" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${chalkFilterId})`}>
        <path className="nav-chalk-stroke" pathLength="1" d="M88 10C77 3 57 2 39 5C17 6 3 14 5 24C6 36 27 41 52 39C78 39 96 31 95 21C95 16 92 12.5 88 10Z" />
        <path className="nav-chalk-stroke nav-chalk-echo" pathLength="1" d="M89 12C76 5 57 5 37 7C15 9 6 16 8 25C12 35 34 39 58 36C79 35 92 29 93 23C94 19 92 14 89 12Z" />
      </g>
    </svg>
  </span>

}
