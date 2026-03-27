"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { RefreshCw, Image as ImageIcon, Video, MessageSquare, Heart, MessageCircle, Share2, Eye } from "lucide-react"
import { useMediaLibrary } from "@/hooks/media/media"
import { useAccounts } from "@/contexts/accountsContext"
import { formatRelativeTime, formatCompactNumber } from "@/utils/formatting"

type TabType = "photos" | "videos" | "feed"

export default function MediaLibraryPage() {
  const { photos, videos, feed, loading, error, fetchPhotos, fetchVideos, fetchFeed } = useMediaLibrary()
  const { accounts } = useAccounts()
  const [selectedAccount, setSelectedAccount] = useState<string>("")
  const [selectedPlatform, setSelectedPlatform] = useState<string>("facebook")
  const [since, setSince] = useState<string>("")
  const [until, setUntil] = useState<string>("")
  const [activeTab, setActiveTab] = useState<TabType>("photos")

  useEffect(() => {
    if (accounts.length > 0 && !selectedAccount) {
      setSelectedAccount(accounts[0].id)
      setSelectedPlatform(accounts[0].platform)
    }
  }, [accounts, selectedAccount])

  const handleLoadPhotos = async () => {
    if (selectedAccount) {
      await fetchPhotos(selectedAccount, selectedPlatform, 20, since || undefined, until || undefined)
    }
  }

  const handleLoadVideos = async () => {
    if (selectedAccount) {
      await fetchVideos(selectedAccount, selectedPlatform, 20, since || undefined, until || undefined)
    }
  }

  const handleLoadFeed = async () => {
    if (selectedAccount) {
      await fetchFeed(selectedAccount, selectedPlatform, 20, since || undefined, until || undefined)
    }
  }

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab)
    if (tab === "photos") handleLoadPhotos()
    else if (tab === "videos") handleLoadVideos()
    else if (tab === "feed") handleLoadFeed()
  }

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Media Library</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your photos, videos, and feed posts
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Filters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Account</label>
                <select
                  value={selectedAccount}
                  onChange={(e) => {
                    setSelectedAccount(e.target.value)
                    const account = accounts.find((a) => a.id === e.target.value)
                    if (account) setSelectedPlatform(account.platform)
                  }}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.displayName} ({account.platform})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Since</label>
                <input
                  type="date"
                  value={since}
                  onChange={(e) => setSince(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Until</label>
                <input
                  type="date"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                />
              </div>

              <div className="flex items-end">
                <Button onClick={() => handleTabChange(activeTab)} disabled={loading} className="w-full">
                  <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  Load
                </Button>
              </div>
            </div>

            {error && <div className="text-sm text-destructive">{error}</div>}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <div className="flex gap-2 border-b">
            <button
              onClick={() => handleTabChange("photos")}
              className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors ${
                activeTab === "photos"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              Photos ({photos.length})
            </button>
            <button
              onClick={() => handleTabChange("videos")}
              className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors ${
                activeTab === "videos"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Video className="h-4 w-4" />
              Videos ({videos.length})
            </button>
            <button
              onClick={() => handleTabChange("feed")}
              className={`flex items-center gap-2 px-4 py-2 font-medium transition-colors ${
                activeTab === "feed"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Feed ({feed.length})
            </button>
          </div>

          {activeTab === "photos" && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Photos</CardTitle>
                  <CardDescription>All photos from your {selectedPlatform} page</CardDescription>
                </div>
                <Button onClick={handleLoadPhotos} disabled={loading} variant="outline">
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading photos...</div>
                ) : photos.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No photos found</div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {photos.map((photo) => (
                      <a
                        key={photo.id}
                        href={photo.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative overflow-hidden rounded-lg border hover:border-primary transition-colors"
                      >
                        <Image
                          src={photo.picture}
                          alt={photo.name || "Photo"}
                          width={200}
                          height={200}
                          className="w-full h-48 object-cover group-hover:scale-105 transition-transform"
                          unoptimized
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="text-white text-sm font-medium">View</span>
                        </div>
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-2">
                          <p className="text-white text-xs">
                            {formatRelativeTime(new Date(photo.createdTime))}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "videos" && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Videos</CardTitle>
                  <CardDescription>All videos from your {selectedPlatform} page</CardDescription>
                </div>
                <Button onClick={handleLoadVideos} disabled={loading} variant="outline">
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading videos...</div>
                ) : videos.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No videos found</div>
                ) : (
                  <div className="space-y-4">
                    {videos.map((video) => (
                      <a
                        key={video.id}
                        href={video.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-4 border rounded-lg hover:border-primary transition-colors"
                      >
                        <div className="flex gap-4">
                          <div className="flex-1">
                            <h3 className="font-medium line-clamp-1">
                              {video.title || "Untitled Video"}
                            </h3>
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                              {video.description || "No description"}
                            </p>
                            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                              <span>{formatRelativeTime(new Date(video.createdTime))}</span>
                              <span className="flex items-center gap-1">
                                <Eye className="h-3 w-3" />
                                {formatCompactNumber(video.views)} views
                              </span>
                              <span>{Math.round(video.length)}s</span>
                            </div>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "feed" && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Feed Posts</CardTitle>
                  <CardDescription>All posts from your {selectedPlatform} feed</CardDescription>
                </div>
                <Button onClick={handleLoadFeed} disabled={loading} variant="outline">
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading feed...</div>
                ) : feed.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No feed posts found</div>
                ) : (
                  <div className="space-y-4">
                    {feed.map((post) => (
                      <a
                        key={post.id}
                        href={post.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-4 border rounded-lg hover:border-primary transition-colors"
                      >
                        <p className="text-sm line-clamp-3">{post.message}</p>
                        <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                          <span>{formatRelativeTime(new Date(post.createdTime))}</span>
                          <span className="flex items-center gap-1">
                            <Heart className="h-3 w-3" />
                            {formatCompactNumber(post.reactions)}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageCircle className="h-3 w-3" />
                            {formatCompactNumber(post.comments)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Share2 className="h-3 w-3" />
                            {formatCompactNumber(post.shares)}
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
