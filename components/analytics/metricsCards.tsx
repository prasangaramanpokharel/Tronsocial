"use client"

import { Card, CardContent } from "@/components/ui/card"
import { TrendingUp, TrendingDown } from "lucide-react"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"
import type { MetricCard } from "@/types/analytics"

interface MetricsCardsProps {
  cards: MetricCard[]
  isLoading: boolean
}

export function MetricsCards({ cards, isLoading }: MetricsCardsProps) {
  return (
    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
      {isLoading
        ? Array.from({ length: 7 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="h-3 w-16 rounded bg-muted animate-pulse mb-3" />
                <div className="h-7 w-14 rounded bg-muted animate-pulse mb-2" />
                <div className="h-3 w-12 rounded bg-muted animate-pulse" />
              </CardContent>
            </Card>
          ))
        : cards.map((metric) => (
            <Card key={metric.name} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-muted-foreground">{metric.name}</p>
                  <div className={`h-7 w-7 rounded-lg ${metric.bg} flex items-center justify-center`}>
                    <metric.icon className={`h-3.5 w-3.5 ${metric.color}`} />
                  </div>
                </div>
                <div className="text-xl font-bold">
                  {metric.isPercentage ? `${metric.value.toFixed(1)}%` : formatCompactNumber(metric.value)}
                </div>
                {metric.change !== 0 && (
                  <div className="flex items-center gap-1 mt-1">
                    {metric.change >= 0 ? (
                      <TrendingUp className="h-3 w-3 text-green-500" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-destructive" />
                    )}
                    <span className={`text-xs ${metric.change >= 0 ? "text-green-500" : "text-destructive"}`}>
                      {metric.change >= 0 ? "+" : ""}{formatPercentage(metric.change)}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
    </div>
  )
}
