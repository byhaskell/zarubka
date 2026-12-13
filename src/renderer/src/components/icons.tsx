const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const
}

export const ImportIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3" />
  </svg>
)

export const SettingsIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
)

export const LockIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
)

export const ExportIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <path d="M12 15V3M7 8l5-5 5 5M4 17v3h16v-3" />
  </svg>
)

export const OutlineIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <path d="M4 6h16M8 12h12M8 18h12" />
  </svg>
)

export const PanelIcon = (): React.JSX.Element => (
  <svg {...base} aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M15 4v16" />
  </svg>
)

export const SavedIcon = (): React.JSX.Element => (
  <svg {...base} className="saved-icon" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
)

export const DraftIcon = (): React.JSX.Element => (
  <svg {...base} className="draft-icon" aria-hidden="true">
    <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
  </svg>
)

export const FlagUk = (): React.JSX.Element => (
  <svg className="flag" width="15" height="10" viewBox="0 0 3 2" aria-hidden="true">
    <rect width="3" height="1" fill="#0057b7" />
    <rect y="1" width="3" height="1" fill="#ffd700" />
  </svg>
)

export const FlagEn = (): React.JSX.Element => (
  <svg
    className="flag"
    width="15"
    height="10"
    viewBox="0 0 60 30"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <rect width="60" height="30" fill="#012169" />
    <path d="M0 0l60 30M60 0L0 30" stroke="#fff" strokeWidth="6" />
    <path d="M0 0l60 30M60 0L0 30" stroke="#c8102e" strokeWidth="2" />
    <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
    <path d="M30 0v30M0 15h60" stroke="#c8102e" strokeWidth="6" />
  </svg>
)
