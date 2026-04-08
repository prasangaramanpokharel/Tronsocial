"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { 
  Instagram, CheckCircle, XCircle, AlertTriangle, RefreshCw,
  MessageSquare, BarChart3, Edit3, Users, Settings, ExternalLink
} from "lucide-react"

interface PermissionTest {
  permission: string
  status: "success" | "error" | "permission_required" | "unknown"
  message: string
  apiCall?: string
  result?: {
    success?: boolean
    error?: string
    status?: string
    results?: unknown[]
    [key: string]: unknown
  }
  solution?: {
    step1: string
    step2: string
    step3: string
    step4: string
    step5: string
  }
}

export default function InstagramPermissionsTestPage() {
  const [testing, setTesting] = useState(false)
  const [results, setResults] = useState<PermissionTest[]>([])
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  const runPermissionTests = async () => {
    setTesting(true)
    setResults([])

    const permissions = [
      {
        permission: "instagram_business_content_publish",
        endpoint: "/api/v1/test/instagram-review",
        description: "Create and publish Instagram posts"
      },
      {
        permission: "instagram_business_manage_insights", 
        endpoint: "/api/v1/test/instagram-review",
        description: "Access Instagram analytics and insights"
      },
      {
        permission: "instagram_business_manage_comments",
        endpoint: "/api/v1/test/instagram-review", 
        description: "Read and reply to Instagram comments"
      },
       {
         permission: "instagram_business_manage_messages",
         endpoint: "/api/v1/test/instagram-review",
         description: "Read and send Instagram direct messages"
       }
    ]

    const testResults: PermissionTest[] = []

    for (const perm of permissions) {
      try {
        const response = await fetch(perm.endpoint, { 
          credentials: "include",
          headers: { "Content-Type": "application/json" }
        })
         const data = await response.json() as {
           success?: boolean
           error?: string
           results?: Array<{ status: string; solution?: { step1: string; step2: string; step3: string; step4: string; step5: string }; [key: string]: unknown }>
           [key: string]: unknown
         }

        if (response.ok && data.results) {
           // Handle instagram-review endpoint response with results array
           const accountResults = data.results as Array<{
             accountId?: string
             displayName?: string
             tests?: Record<string, { success: boolean; message: string }>
           }>
           
           if (accountResults.length > 0) {
             const firstAccount = accountResults[0]
             const testMap: Record<string, string> = {
               "instagram_business_content_publish": "contentPublish",
               "instagram_business_manage_insights": "manageInsights",
               "instagram_business_manage_comments": "manageComments",
               "instagram_business_manage_messages": "manageMessages"
             }
             
             const testKey = testMap[perm.permission]
             const test = testKey ? (firstAccount.tests?.[testKey] as { success: boolean; message: string } | undefined) : undefined
             
             if (test) {
               testResults.push({
                 permission: perm.permission,
                 status: test.success ? "success" : "permission_required",
                 message: test.success 
                   ? `✅ ${test.message}`
                   : test.message.includes("permission") || test.message.includes("Review")
                   ? `⚠️ ${test.message}`
                   : `❌ ${test.message}`,
                 apiCall: perm.endpoint,
                 result: test
               })
             } else {
               testResults.push({
                 permission: perm.permission,
                 status: "error",
                 message: `❌ Test not found in results`,
                 apiCall: perm.endpoint
               })
             }
           } else {
             testResults.push({
               permission: perm.permission,
               status: "error",
               message: `❌ No accounts found to test`,
               apiCall: perm.endpoint,
               result: data
             })
           }
         } else {
           testResults.push({
             permission: perm.permission,
             status: "error", 
             message: `❌ HTTP ${response.status}: ${(data as Record<string, unknown>).error || "Request failed"}`,
             apiCall: perm.endpoint,
             result: data
           })
         }
      } catch (error) {
        testResults.push({
          permission: perm.permission,
          status: "error",
          message: `❌ Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
          apiCall: perm.endpoint
        })
      }
    }

    setResults(testResults)
    setLastUpdated(new Date().toLocaleString())
    setTesting(false)
  }

  const getStatusIcon = (status: PermissionTest["status"]) => {
    switch (status) {
      case "success": return <CheckCircle className="h-5 w-5 text-green-500" />
      case "error": return <XCircle className="h-5 w-5 text-red-500" />
      case "permission_required": return <AlertTriangle className="h-5 w-5 text-yellow-500" />
      default: return <AlertTriangle className="h-5 w-5 text-gray-500" />
    }
  }

  const getStatusBadge = (status: PermissionTest["status"]) => {
    switch (status) {
      case "success": return <Badge className="bg-green-500">Working</Badge>
      case "error": return <Badge variant="destructive">Error</Badge>
      case "permission_required": return <Badge className="bg-yellow-500">Review Required</Badge>
      default: return <Badge variant="secondary">Unknown</Badge>
    }
  }

  const successCount = results.filter(r => r.status === "success").length
  const totalCount = results.length

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Instagram className="h-6 w-6 text-pink-500" />
            Instagram Permissions Test
          </h1>
          <p className="text-muted-foreground mt-1">
            Test Instagram Business API permissions for Facebook App Review
          </p>
        </div>
        <Button onClick={runPermissionTests} disabled={testing}>
          {testing ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Testing...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              Run Tests
            </>
          )}
        </Button>
      </div>

      {/* Status Overview */}
      {results.length > 0 && (
        <Alert className={successCount === totalCount ? "border-green-200 bg-green-50" : "border-yellow-200 bg-yellow-50"}>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Test Results Summary</AlertTitle>
          <AlertDescription>
            {successCount} of {totalCount} permissions working. 
            {lastUpdated && ` Last updated: ${lastUpdated}`}
            {successCount === totalCount ? (
              <span className="block mt-2 text-green-700 font-medium">
                ✅ All permissions ready for Facebook App Review!
              </span>
            ) : (
              <span className="block mt-2 text-yellow-700 font-medium">
                ⚠️ Some permissions need Facebook App Review approval.
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Results */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="details">Detailed Results</TabsTrigger>
          <TabsTrigger value="solutions">Solutions</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { 
                key: "content_publish", 
                title: "Content Publishing", 
                icon: <Edit3 className="h-5 w-5" />,
                permission: "instagram_business_content_publish"
              },
              { 
                key: "insights", 
                title: "Analytics & Insights", 
                icon: <BarChart3 className="h-5 w-5" />,
                permission: "instagram_business_manage_insights"
              },
              { 
                key: "comments", 
                title: "Comment Management", 
                icon: <Users className="h-5 w-5" />,
                permission: "instagram_business_manage_comments"
              },
              { 
                key: "messages", 
                title: "Direct Messages", 
                icon: <MessageSquare className="h-5 w-5" />,
                permission: "instagram_business_manage_messages"
              }
            ].map((item) => {
              const result = results.find(r => r.permission === item.permission)
              return (
                <Card key={item.key}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {item.icon}
                        {item.title}
                      </div>
                      {result && getStatusIcon(result.status)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {result ? (
                      <>
                        {getStatusBadge(result.status)}
                        <p className="text-xs text-muted-foreground mt-2">
                          {result.message.replace(/[✅❌⚠️]/g, "").trim()}
                        </p>
                      </>
                    ) : (
                      <Badge variant="outline">Not Tested</Badge>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="details">
          <div className="space-y-4">
            {results.map((result, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-base flex items-center justify-between">
                    <span>{result.permission.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</span>
                    {getStatusIcon(result.status)}
                  </CardTitle>
                  <CardDescription>
                    API Endpoint: <code className="bg-muted px-1 rounded text-xs">{result.apiCall}</code>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      {getStatusBadge(result.status)}
                    </div>
                    <p className="text-sm">{result.message}</p>
                    
                    {result.result && (
                      <details className="group">
                        <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                          View API Response ↓
                        </summary>
                        <pre className="mt-2 p-3 bg-muted rounded text-xs overflow-auto max-h-40">
                          {JSON.stringify(result.result, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="solutions">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Facebook App Review Setup
                </CardTitle>
                <CardDescription>
                  Follow these steps to get your Instagram permissions approved
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <a 
                        href="https://developers.facebook.com/" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open Facebook Developers
                      </a>
                    </Button>
                    <span className="text-sm text-muted-foreground">→ Go to your app dashboard</span>
                  </div>

                   <div className="space-y-2 text-sm">
                     <p className="font-medium">Steps for App Review:</p>
                     <ol className="list-decimal list-inside space-y-1 text-muted-foreground ml-4">
                       <li>Navigate to App Review → Permissions and Features</li>
                       <li>Find each Instagram permission that shows &quot;Review Required&quot;</li>
                       <li>Click &quot;Get advanced access&quot; for each permission</li>
                       <li>Provide use case and screenshots from this test page</li>
                       <li>Submit for review (typically takes 3-7 business days)</li>
                       <li>Reconnect Instagram accounts after approval</li>
                     </ol>
                   </div>
                </div>
              </CardContent>
            </Card>

            {results.filter(r => r.solution).map((result, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {result.permission} - Required Steps
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {result.solution && (
                    <ol className="list-decimal list-inside space-y-2 text-sm">
                      <li>{result.solution.step1}</li>
                      <li>{result.solution.step2}</li>
                      <li>{result.solution.step3}</li>
                      <li>{result.solution.step4}</li>
                      <li>{result.solution.step5}</li>
                    </ol>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}