"use client"

import { useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart2, TrendingUp, TrendingDown } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { formatCompactNumber } from "@/utils/formatting"
import type { ChartMetric, TrendPoint } from "@/types/analytics"

const platformColors: Record<string, string> = {
  facebook: "#1877F2",
  instagram: "#E1306C",
  tiktok: "#010101",
  youtube: "#FF0000",
}

const chartConfig: ChartConfig = {
  facebook: { label: "Facebook", color: "#1877F2" },
  instagram: { label: "Instagram", color: "#E1306C" },
  tiktok: { label: "TikTok", color: "#6d28d9" },
  youtube: { label: "YouTube", color: "#FF0000" },
}

interface EngagementChartProps {
  trends: TrendPoint[]
  metric: ChartMetric
  onMetricChange: (metric: ChartMetric) => void
  platformFilter: string
  connectedPlatforms: string[]
  isLoading: boolean
  timeRange: string
}

export function EngagementChart({
  trends,
  metric,
  onMetricChange,
  platformFilter,
  connectedPlatforms,
  isLoading,
  timeRange,
}: EngagementChartProps) {
  const growthRate = useMemo(() => {
    if (trends.length < 2) return null
    const mid = Math.floor(trends.length / 2)
    const sum = (rows: typeof trends) =>
      rows.reduce((acc, row) =>
        acc + (platformFilter === "all"
          ? row.facebook + row.instagram + row.tiktok + row.youtube
          : (row[platformFilter] as number | undefined) ?? 0), 0)
    const prev = sum(trends.slice(0, mid))
    const curr = sum(trends.slice(mid))
    if (prev === 0 && curr === 0) return null
    if (prev === 0) return 100
    return Math.round(((curr - prev) / prev) * 100)
  }, [trends, platformFilter])

  const activeLines = platformFilter === "all"
    ? (connectedPlatforms.length > 0 ? connectedPlatforms : ["facebook", "instagram", "tiktok", "youtube"])
    : [platformFilter]
  const linesWithData = activeLines.filter((p) => trends.some((t) => ((t[p] as number | undefined) ?? 0) > 0))
  const chartLines = linesWithData.length > 0 ? linesWithData : activeLines

  const rangeLabel = timeRange === "1d" ? "today" : timeRange === "7d" ? "7 days" : timeRange === "14d" ? "14 days" : timeRange === "28d" ? "28 days" : timeRange === "30d" ? "30 days" : "90 days"

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2 flex-wrap">
              Engagement Over Time
              {growthRate !== null && (
                <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                  growthRate >= 0 ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-destructive/15 text-destructive"
                }`}>
                  {growthRate >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {growthRate >= 0 ? "+" : ""}{growthRate}%
                </span>
              )}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Daily {metric} · last {rangeLabel}
              {platformFilter !== "all" && <span className="ml-1">· {platformFilter} only</span>}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 self-start shrink-0">
            {(["engagement", "impressions", "reach"] as ChartMetric[]).map((m) => (
              <button
                key={m}
                onClick={() => onMetricChange(m)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  metric === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-[280px] flex items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : trends.length === 0 ? (
          <div className="h-[280px] flex flex-col items-center justify-center text-center gap-2">
            <BarChart2 className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No {metric} data for this period</p>
            <p className="text-xs text-muted-foreground">Connect an account and publish posts to see analytics here</p>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[280px] w-full">
            <LineChart data={trends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: string) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                className="fill-muted-foreground"
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => formatCompactNumber(v)}
                className="fill-muted-foreground"
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {chartLines.map((platform) => (
                <Line
                  key={platform}
                  type="monotone"
                  dataKey={platform}
                  stroke={chartConfig[platform]?.color ?? platformColors[platform] ?? "#888"}
                  strokeWidth={2.5}
                  dot={trends.length <= 14 ? { r: 3.5, fill: chartConfig[platform]?.color ?? platformColors[platform] ?? "#888" } : false}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
