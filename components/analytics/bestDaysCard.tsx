"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CalendarDays } from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { formatCompactNumber } from "@/utils/formatting"
import type { BestTimesData } from "@/types/analytics"

const chartConfig: ChartConfig = {
  engagement: { label: "Avg Engagement", color: "#22c55e" },
}

interface BestDaysCardProps {
  bestTimes: BestTimesData | null
  isLoading: boolean
}

export function BestDaysCard({ bestTimes, isLoading }: BestDaysCardProps) {
  if (!bestTimes || bestTimes.bestDays.length === 0) return null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-green-500" />
          Best Days to Post
        </CardTitle>
        <CardDescription className="text-xs">Average engagement by day of week</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-[180px] flex items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : bestTimes.bestDays.length > 0 ? (
          <ChartContainer config={chartConfig} className="h-[180px] w-full">
            <BarChart data={[...bestTimes.bestDays].sort((a, b) => a.dow - b.dow)} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatCompactNumber(v)} className="fill-muted-foreground" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="avgEngagement" name="Avg Engagement" radius={[4, 4, 0, 0]}>
                {[...bestTimes.bestDays].sort((a, b) => a.dow - b.dow).map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.avgEngagement === Math.max(...bestTimes.bestDays.map((d) => d.avgEngagement)) ? "#22c55e" : "#86efac"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-8">Publish more posts to see best days</p>
        )}
      </CardContent>
    </Card>
  )
}
