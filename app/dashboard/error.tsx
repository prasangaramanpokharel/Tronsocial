'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function DashboardError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('Dashboard error:', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard Error</h2>
          <p className="mt-2 text-gray-600">
            Failed to load the dashboard. Please try again.
          </p>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-sm text-yellow-700 font-mono break-words">
            {error.message}
          </p>
        </div>

        <div className="flex gap-3">
          <Button onClick={reset} className="flex-1">
            Retry
          </Button>
          <Button
            onClick={() => (window.location.href = '/')}
            variant="outline"
            className="flex-1"
          >
            Home
          </Button>
        </div>
      </div>
    </div>
  )
}
