"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Users } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { formatCompactNumber } from "@/utils/formatting"

const platformColors: Record<string, string> = {
  facebook: "#1877F2",
  instagram: "#E1306C",
  tiktok: "#6d28d9",
  youtube: "#FF0000",
}

const chartConfig: ChartConfig = {
  facebook: { label: "Facebook", color: "#1877F2" },
  instagram: { label: "Instagram", color: "#E1306C" },
  tiktok: { label: "TikTok", color: "#6d28d9" },
  youtube: { label: "YouTube", color: "#FF0000" },
}

interface FollowersGrowthChartProps {
  growthData: Array<Record<string, number | string>>
  connectedPlatforms: string[]
  isLoading: boolean
  timeRange: string
}

export function FollowersGrowthChart({ growthData, connectedPlatforms, isLoading, timeRange }: FollowersGrowthChartProps) {
  if (growthData.length === 0 && !isLoading) return null

  const growthPlatforms = growthData.length > 0
    ? Array.from(new Set(growthData.flatMap((row) => Object.keys(row).filter((k) => k !== "date"))))
    : connectedPlatforms

  const rangeLabel = timeRange === "1d" ? "today" : timeRange === "7d" ? "7 days" : timeRange === "14d" ? "14 days" : timeRange === "28d" ? "28 days" : timeRange === "30d" ? "30 days" : "90 days"

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="h-4 w-4 text-purple-500" />
          Followers Growth
        </CardTitle>
        <CardDescription className="text-xs">Follower count over time · last {rangeLabel}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-[220px] flex items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[220px] w-full">
            <LineChart data={growthData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: string) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                className="fill-muted-foreground"
              />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatCompactNumber(v)} className="fill-muted-foreground" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {growthPlatforms.map((p) => (
                <Line key={p} type="monotone" dataKey={p} stroke={chartConfig[p as keyof typeof chartConfig]?.color ?? platformColors[p] ?? "#888"} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              ))}
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
