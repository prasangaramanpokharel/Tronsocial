"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export default function InstagramBusinessTestPage() {
  const [accessToken, setAccessToken] = useState("")
  const [igUserId, setIgUserId] = useState("")
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<any>(null)

  const runTests = async (testType?: string) => {
    setLoading(true)
    try {
      const response = await fetch("/api/v1/test/instagram-business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accessToken,
          igUserId,
          testType
        })
      })
      
      const data = await response.json()
      setResults(data)
    } catch (error) {
      console.error("Test failed:", error)
      setResults({ error: "Failed to run tests" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Instagram Business API Test</h1>
        <p className="text-muted-foreground">
          Test Instagram Business API permissions to satisfy Facebook App Review requirements
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Test Configuration</CardTitle>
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
          </div>
          
          <div>
            <label className="text-sm font-medium">Instagram Business Account ID</label>
            <Input
              value={igUserId}
              onChange={(e) => setIgUserId(e.target.value)}
              placeholder="Enter Instagram Business account ID (e.g., 17841400008460056)"
              className="mt-1"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => runTests()}
              disabled={!accessToken || !igUserId || loading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {loading ? "Running Tests..." : "Run All Tests"}
            </Button>
            
            <Button
              variant="outline"
              onClick={() => runTests("content_publish")}
              disabled={!accessToken || !igUserId || loading}
            >
              Test Publishing
            </Button>
            
            <Button
              variant="outline"
              onClick={() => runTests("manage_insights")}
              disabled={!accessToken || !igUserId || loading}
            >
              Test Insights
            </Button>
            
            <Button
              variant="outline"
              onClick={() => runTests("manage_comments")}
              disabled={!accessToken || !igUserId || loading}
            >
              Test Comments
            </Button>
          </div>
        </CardContent>
      </Card>

      {results && (
        <Card>
          <CardHeader>
            <CardTitle>Test Results</CardTitle>
            {results.timestamp && (
              <p className="text-sm text-muted-foreground">
                Run at: {new Date(results.timestamp).toLocaleString()}
              </p>
            )}
          </CardHeader>
          <CardContent>
            {results.error ? (
              <div className="text-red-600 font-medium">Error: {results.error}</div>
            ) : (
              <div className="space-y-4">
                {results.results && Object.entries(results.results).map(([key, result]: [string, any]) => (
                  <Card key={key} className="border-l-4 border-l-blue-500">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{result.permission}</CardTitle>
                        <Badge variant={result.status === 'success' ? 'default' : 'destructive'}>
                          {result.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">API Call: {result.api_call}</p>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-48">
                        {JSON.stringify(result.response, null, 2)}
                      </pre>
                    </CardContent>
                  </Card>
                ))}
                
                {results.instructions && (
                  <Card className="border-l-4 border-l-green-500">
                    <CardHeader>
                      <CardTitle className="text-base">Instructions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <p><strong>Purpose:</strong> {results.instructions.purpose}</p>
                        <div>
                          <strong>Permissions Tested:</strong>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {results.instructions.permissions_tested?.map((perm: string) => (
                              <Badge key={perm} variant="outline">{perm}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <strong>Next Steps:</strong>
                          <ol className="list-decimal list-inside mt-1 space-y-1">
                            {results.instructions.next_steps?.map((step: string, i: number) => (
                              <li key={i}>{step}</li>
                            ))}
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
          <CardTitle className="text-base text-yellow-800">How to Get Required Information</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-yellow-700">
          <div className="space-y-2">
            <p><strong>Access Token:</strong> Connect an Instagram Business account in your app, then extract the access token from the database or browser DevTools.</p>
            <p><strong>Instagram User ID:</strong> Look in your connected accounts - it&apos;s usually stored as the account ID without the &quot;instagram_&quot; prefix.</p>
            <p><strong>Purpose:</strong> These API calls will register in Facebook&apos;s system as completed test calls, satisfying the &quot;0 of 1 API call(s) required&quot; requirement.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}