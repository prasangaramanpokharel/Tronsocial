"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"

export default function InstagramReviewTestPage() {
  const [accessToken, setAccessToken] = useState("")
  const [igUserId, setIgUserId] = useState("")
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<any>(null)

  const runAPITests = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/v1/test/instagram-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accessToken,
          igUserId
        })
      })
      
      const data = await response.json()
      setResults(data)
    } catch (error) {
      console.error("Test failed:", error)
      setResults({ error: "Failed to run API tests" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Instagram Business API Review Tests</h1>
        <p className="text-muted-foreground">
          This page performs the required API calls to satisfy Facebook App Review requirements for Instagram Business permissions.
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Required Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Instagram Business Account Access Token</label>
            <Input
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="Enter Instagram Business account access token"
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Get this from Dashboard → Accounts → Connected Instagram account
            </p>
          </div>
          
          <div>
            <label className="text-sm font-medium">Instagram Business Account ID</label>
            <Input
              value={igUserId}
              onChange={(e) => setIgUserId(e.target.value)}
              placeholder="Enter Instagram Business account ID"
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Found in Dashboard → Accounts → Instagram account details
            </p>
          </div>

          <Button
            onClick={runAPITests}
            disabled={!accessToken || !igUserId || loading}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {loading ? "Running Required API Tests..." : "Run Facebook App Review API Tests"}
          </Button>
        </CardContent>
      </Card>

      {results && (
        <Card>
          <CardHeader>
            <CardTitle>API Test Results</CardTitle>
            {results.timestamp && (
              <p className="text-sm text-muted-foreground">
                Completed at: {new Date(results.timestamp).toLocaleString()}
              </p>
            )}
          </CardHeader>
          <CardContent>
            {results.error ? (
              <div className="text-red-600 font-medium">Error: {results.error}</div>
            ) : (
              <div className="space-y-6">
                {results.tests && Object.entries(results.tests).map(([key, test]: [string, any]) => (
                  <Card key={key} className={`border-l-4 ${test.success ? 'border-l-green-500' : 'border-l-red-500'}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{test.permission}</CardTitle>
                        <Badge variant={test.success ? 'default' : 'destructive'}>
                          {test.success ? 'SUCCESS' : 'FAILED'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">API Call: {test.endpoint}</p>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-3">
                        <strong className="text-sm">Purpose:</strong>
                        <p className="text-sm text-muted-foreground">{test.purpose}</p>
                      </div>
                      <div className="mb-3">
                        <strong className="text-sm">Response:</strong>
                        <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-32 mt-1">
                          {JSON.stringify(test.response, null, 2)}
                        </pre>
                      </div>
                      {test.error && (
                        <div className="text-red-600 text-sm">
                          <strong>Error:</strong> {test.error}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                
                {results.summary && (
                  <Card className="border-l-4 border-l-blue-500 bg-blue-50">
                    <CardHeader>
                      <CardTitle className="text-base">Summary for Facebook App Review</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <p><strong>Total Tests:</strong> {results.summary.total}</p>
                        <p><strong>Successful:</strong> {results.summary.successful}</p>
                        <p><strong>Failed:</strong> {results.summary.failed}</p>
                        <p className="text-blue-700">
                          <strong>Status:</strong> {results.summary.status}
                        </p>
                        <div className="mt-4">
                          <strong>Next Steps:</strong>
                          <ol className="list-decimal list-inside mt-1 space-y-1">
                            <li>Save these test results as proof of API testing</li>
                            <li>Upload screenshots to Facebook App Review</li>
                            <li>Submit for review with completed use case descriptions</li>
                          </ol>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="mt-6 bg-yellow-50 border-yellow-200">
        <CardHeader>
          <CardTitle className="text-base text-yellow-800">For Facebook App Review</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-yellow-700">
          <div className="space-y-2">
            <p><strong>This tool demonstrates:</strong></p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>instagram_business_content_publish:</strong> Creates media containers for Instagram posts</li>
              <li><strong>instagram_business_manage_insights:</strong> Retrieves Instagram account analytics and metrics</li>  
              <li><strong>instagram_business_manage_comments:</strong> Fetches and manages comments on Instagram posts</li>
            </ul>
            <p className="mt-4"><strong>Usage in Production:</strong> These APIs power our social media management features including post scheduling, analytics dashboards, and community management tools.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}