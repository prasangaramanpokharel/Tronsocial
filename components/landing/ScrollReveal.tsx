"use client"

import { useEffect, useRef, type ReactNode, type CSSProperties } from "react"

type Props = {
  children: ReactNode
  className?: string
  delay?: number
  style?: CSSProperties
}

export default function ScrollReveal({ children, className = "", delay = 0, style }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.style.animationDelay = `${delay}ms`
          el.setAttribute("data-visible", "true")
          observer.unobserve(el)
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [delay])

  return (
    <div
      ref={ref}
      data-visible="false"
      className={className}
      style={style}
      // data-visible=false: hidden & translated; data-visible=true: animate-fade-up
    >
      {children}
    </div>
  )
}
