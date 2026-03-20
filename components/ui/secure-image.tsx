"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

interface SecureImageProps {
  src: string | null
  alt: string
  width: number
  height: number
  className?: string
  fallback?: React.ReactNode
}

/**
 * SecureImage component that handles both legacy local uploads and secure Cloudinary URLs
 * For Cloudinary URLs, it fetches the optimized URL and displays the image
 * For legacy uploads, it displays them directly
 */
export function SecureImage({ 
  src, 
  alt, 
  width, 
  height, 
  className, 
  fallback 
}: SecureImageProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!src) {
      setLoading(false)
      return
    }

    // If it's a Cloudinary secure URL, fetch the signed URL
    if (src.includes('/api/v1/media/secure/')) {
      fetch(`${src}?download=true&json=true`, { 
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      })
        .then(async (response) => {
          if (!response.ok) throw new Error('Failed to fetch secure image')
          const data = await response.json()
          if (data.url) {
            setImageSrc(data.url)
          } else {
            throw new Error('No URL in response')
          }
        })
        .catch(() => {
          // Fallback: try to get direct secure URL without signed download
          fetch(src, { 
            credentials: 'include',
            headers: { 'Accept': 'application/json' }
          })
            .then(async (response) => {
              if (response.ok) {
                const data = await response.json()
                // Try to use the optimized URL, but remove any problematic transformations
                if (data.url) {
                  // Simple approach: use the cloudinary ID to construct a basic URL
                  const cloudinaryId = data.cloudinaryId
                  const basicUrl = `https://res.cloudinary.com/dn2ycbmrc/image/upload/${cloudinaryId}`
                  setImageSrc(basicUrl)
                } else {
                  setError(true)
                }
              } else {
                setError(true)
              }
            })
            .catch(() => setError(true))
        })
        .finally(() => {
          setLoading(false)
        })
    } else {
      // For legacy local uploads or direct URLs, use them directly
      setImageSrc(src)
      setLoading(false)
    }
  }, [src])

  if (loading) {
    return (
      <div 
        className={cn(
          "animate-pulse bg-muted rounded-lg flex items-center justify-center",
          className
        )}
        style={{ width, height }}
      >
        <div className="text-xs text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (error || !imageSrc) {
    return fallback || (
      <div 
        className={cn(
          "bg-muted rounded-lg flex items-center justify-center border border-border",
          className
        )}
        style={{ width, height }}
      >
        <div className="text-xs text-muted-foreground text-center px-2">
          {error ? "Failed to load" : "No image"}
        </div>
      </div>
    )
  }

  return (
    <Image
      src={imageSrc}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={() => setError(true)}
    />
  )
}