"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { RefreshCw, Leaf, X } from "lucide-react"

interface PostOptionsProps {
  isRecurring: boolean
  onToggleRecurring: () => void
  recurringFrequency: "daily" | "weekly" | "monthly"
  onFrequencyChange: (v: "daily" | "weekly" | "monthly") => void
  recurringEndDate: string
  onEndDateChange: (v: string) => void
  isEvergreen: boolean
  onToggleEvergreen: () => void
}

export function PostOptions({
  isRecurring, onToggleRecurring,
  recurringFrequency, onFrequencyChange,
  recurringEndDate, onEndDateChange,
  isEvergreen, onToggleEvergreen,
}: PostOptionsProps) {
  return (
    <div className="rounded-lg border p-4 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Post Options</p>

      <div className="flex items-start gap-3">
        <button
          onClick={onToggleRecurring}
          className={`mt-0.5 h-4 w-8 rounded-full transition-colors shrink-0 relative ${isRecurring ? "bg-blue-500" : "bg-muted"}`}
        >
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${isRecurring ? "translate-x-4" : "translate-x-0.5"}`} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-sm font-medium">Recurring post</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Automatically re-publish on a schedule</p>
          {isRecurring && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <Select value={recurringFrequency} onValueChange={(v) => onFrequencyChange(v as "daily" | "weekly" | "monthly")}>
                <SelectTrigger className="h-7 text-xs w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="date"
                value={recurringEndDate}
                onChange={(e) => onEndDateChange(e.target.value)}
                placeholder="End date (optional)"
                className="h-7 text-xs w-36"
              />
              {recurringEndDate && (
                <button onClick={() => onEndDateChange("")} className="text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3">
        <button
          onClick={onToggleEvergreen}
          className={`mt-0.5 h-4 w-8 rounded-full transition-colors shrink-0 relative ${isEvergreen ? "bg-green-500" : "bg-muted"}`}
        >
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${isEvergreen ? "translate-x-4" : "translate-x-0.5"}`} />
        </button>
        <div>
          <div className="flex items-center gap-1.5">
            <Leaf className="h-3.5 w-3.5 text-green-500" />
            <span className="text-sm font-medium">Add to Evergreen Queue</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Auto-recycle this post when queue is low</p>
        </div>
      </div>
    </div>
  )
}
