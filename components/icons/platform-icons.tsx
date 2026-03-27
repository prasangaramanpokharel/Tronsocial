import type { SVGProps } from "react"

export function FacebookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="24" height="24" rx="6" fill="#1877F2" />
      <path
        d="M16.5 12H13.75V20H10.75V12H9V9.5H10.75V8C10.75 6.07 11.82 5 13.75 5H16V7.5H14.5C14.08 7.5 13.75 7.67 13.75 8.25V9.5H16L16.5 12Z"
        fill="white"
      />
    </svg>
  )
}

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  // Use static ID to prevent hydration mismatch
  const gradientId = "instagram-gradient"
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="24" height="24" rx="6" fill={`url(#${gradientId})`} />
      <defs>
        <radialGradient
          id={gradientId}
          cx="30%"
          cy="107%"
          r="150%"
          gradientUnits="objectBoundingBox"
        >
          <stop offset="0%" stopColor="#fdf497" />
          <stop offset="5%" stopColor="#fdf497" />
          <stop offset="45%" stopColor="#fd5949" />
          <stop offset="60%" stopColor="#d6249f" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="7" y="7" width="10" height="10" rx="3.5" stroke="white" strokeWidth="1.5" fill="none" />
      <circle cx="12" cy="12" r="2.5" stroke="white" strokeWidth="1.5" fill="none" />
      <circle cx="16.2" cy="7.8" r="0.9" fill="white" />
    </svg>
  )
}

export function TikTokIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="24" height="24" rx="6" fill="#010101" />
      <path
        d="M16.5 5.5C16.5 5.5 16.9 8 19.5 8.3V11C19.5 11 17.5 11.1 16 10.1V15.5C16 18 14 20 11.5 20C9 20 7 18 7 15.5C7 13 9 11 11.5 11C11.8 11 12.1 11.03 12.4 11.09V13.7C12.1 13.6 11.8 13.55 11.5 13.55C10.4 13.55 9.5 14.4 9.5 15.5C9.5 16.6 10.4 17.45 11.5 17.45C12.6 17.45 13.55 16.63 13.55 15.5L13.5 4H16.5V5.5Z"
        fill="white"
      />
      <path
        d="M15.5 5.5C15.5 5.5 15.9 8 18.5 8.3"
        stroke="#69C9D0"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M10.5 11.09V13.7C10.2 13.6 9.9 13.55 9.6 13.55C8.5 13.55 7.6 14.4 7.6 15.5C7.6 16.6 8.5 17.45 9.6 17.45"
        stroke="#EE1D52"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function YouTubeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="24" height="24" rx="6" fill="#FF0000" />
      <path
        d="M19.8 8.2C19.6 7.4 18.9 6.8 18.1 6.6C16.8 6.3 12 6.3 12 6.3C12 6.3 7.2 6.3 5.9 6.6C5.1 6.8 4.4 7.5 4.2 8.2C4 9.5 4 12 4 12C4 12 4 14.5 4.2 15.8C4.4 16.6 5.1 17.2 5.9 17.4C7.2 17.7 12 17.7 12 17.7C12 17.7 16.8 17.7 18.1 17.4C18.9 17.2 19.6 16.5 19.8 15.8C20 14.5 20 12 20 12C20 12 20 9.5 19.8 8.2Z"
        fill="white"
      />
      <path d="M10.5 14.5V9.5L14.5 12L10.5 14.5Z" fill="#FF0000" />
    </svg>
  )
}

export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect width="24" height="24" rx="6" fill="#25D366" />
      <path
        d="M12 5C8.134 5 5 8.134 5 12C5 13.387 5.408 14.68 6.11 15.766L5.055 19L8.4 17.963C9.45 18.61 10.68 18.98 12 18.98C15.866 18.98 19 15.846 19 11.98C19 8.114 15.866 5 12 5Z"
        fill="white"
      />
      <path
        d="M9.5 9C9.5 9 9.2 9 9 9.3C8.8 9.6 8.2 10.2 8.2 11.4C8.2 12.6 9.03 13.8 9.15 13.97C9.27 14.14 10.85 16.6 13.3 17.4C14.03 17.66 14.6 17.79 15.04 17.89C15.77 18.07 16.44 18.04 16.97 17.97C17.56 17.89 18.5 17.36 18.7 16.78C18.9 16.2 18.9 15.7 18.83 15.6C18.76 15.5 18.6 15.43 18.35 15.3C18.1 15.17 16.9 14.57 16.67 14.49C16.44 14.41 16.28 14.37 16.12 14.62C15.96 14.87 15.5 15.43 15.36 15.6C15.22 15.77 15.08 15.79 14.83 15.66C14.58 15.53 13.77 15.27 12.82 14.42C12.08 13.76 11.6 12.94 11.46 12.69C11.32 12.44 11.44 12.31 11.57 12.18C11.69 12.06 11.82 11.86 11.95 11.72C12.08 11.58 12.12 11.48 12.2 11.31C12.28 11.14 12.24 11 12.17 10.87C12.1 10.74 11.62 9.54 11.41 9.03C11.21 8.54 11 8.6 10.84 8.59C10.7 8.58 10.54 8.58 10.38 8.58C10.22 8.58 9.96 8.64 9.74 8.89C9.5 9.14 9.5 9 9.5 9Z"
        fill="#25D366"
      />
    </svg>
  )
}

export type PlatformIconProps = {
  platform: string
  size?: number
  className?: string
}

export function PlatformIcon({ platform, size = 40, className = "" }: PlatformIconProps) {
  const style = { width: size, height: size }
  const cls = `shrink-0 ${className}`

  switch (platform) {
    case "facebook":
      return <FacebookIcon style={style} className={cls} />
    case "instagram":
      return <InstagramIcon style={style} className={cls} />
    case "tiktok":
      return <TikTokIcon style={style} className={cls} />
    case "whatsapp":
      return <WhatsAppIcon style={style} className={cls} />
    case "youtube":
      return <YouTubeIcon style={style} className={cls} />
    default:
      return (
        <div
          style={style}
          className={`rounded-xl bg-muted flex items-center justify-center ${cls}`}
        >
          <span className="text-muted-foreground text-xs font-bold uppercase">
            {platform.slice(0, 2)}
          </span>
        </div>
      )
  }
}
