import Image from "next/image"

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center">
        <Image
          src="/images/logo/logo.png"
          alt="SMMAssistant"
          width={48}
          height={48}
          className="dark:invert"
          priority
        />
      </div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  )
}
