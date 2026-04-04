"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { 
  MapPin, 
  ShoppingBag, 
  Hash, 
  AtSign, 
  ChevronDown, 
  ChevronRight, 
  X,
  Plus,
  Instagram
} from "lucide-react"

export interface InstagramLocation {
  id: string
  name: string
  city?: string
  country?: string
}

export interface InstagramProduct {
  id: string
  name: string
  price?: string
  url?: string
}

export interface InstagramMention {
  username: string
  userId?: string
}

export interface StoryOptions {
  hideFromProfile: boolean
  closeToFriends: boolean
  allowReplies: boolean
  allowSharing: boolean
}

export interface ReelsOptions {
  shareToFeed: boolean
  allowComments: boolean
  allowLikes: boolean
  allowSharing: boolean
  allowRemix: boolean
}

interface InstagramOptionsProps {
  // Location tagging
  location?: InstagramLocation
  onLocationChange: (location: InstagramLocation | undefined) => void
  
  // Product tagging (Instagram Shopping)
  products: InstagramProduct[]
  onAddProduct: (product: InstagramProduct) => void
  onRemoveProduct: (productId: string) => void
  
  // User mentions
  mentions: InstagramMention[]
  onAddMention: (mention: InstagramMention) => void
  onRemoveMention: (username: string) => void
  
  // Alt text for accessibility
  altText: string
  onAltTextChange: (text: string) => void
  
  // Story options
  isStoryMode: boolean
  storyOptions?: StoryOptions
  onStoryOptionsChange?: (options: StoryOptions) => void
  
  // Reels options
  isReelsMode: boolean
  reelsOptions?: ReelsOptions
  onReelsOptionsChange?: (options: ReelsOptions) => void
}

export function InstagramOptions({
  location,
  onLocationChange,
  products,
  onAddProduct,
  onRemoveProduct,
  mentions,
  onAddMention,
  onRemoveMention,
  altText,
  onAltTextChange,
  isStoryMode,
  storyOptions,
  onStoryOptionsChange,
  isReelsMode,
  reelsOptions,
  onReelsOptionsChange,
}: InstagramOptionsProps) {
  const [locationInput, setLocationInput] = useState("")
  const [productInput, setProductInput] = useState("")
  const [mentionInput, setMentionInput] = useState("")
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [isProductsOpen, setIsProductsOpen] = useState(false)
  const [isMentionsOpen, setIsMentionsOpen] = useState(false)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)

  const handleAddLocation = () => {
    if (locationInput.trim()) {
      // In production, this would search Instagram's location API
      const newLocation: InstagramLocation = {
        id: `loc_${Date.now()}`,
        name: locationInput.trim(),
        city: "", // Would be populated from API
        country: "" // Would be populated from API
      }
      onLocationChange(newLocation)
      setLocationInput("")
      setIsLocationOpen(false)
    }
  }

  const handleAddProduct = () => {
    if (productInput.trim()) {
      // In production, this would search Instagram's product catalog
      const newProduct: InstagramProduct = {
        id: `prod_${Date.now()}`,
        name: productInput.trim(),
        price: "", // Would be populated from catalog
        url: "" // Would be populated from catalog
      }
      onAddProduct(newProduct)
      setProductInput("")
    }
  }

  const handleAddMention = () => {
    if (mentionInput.trim().startsWith('@')) {
      const username = mentionInput.trim().substring(1)
      if (username && !mentions.some(m => m.username === username)) {
        onAddMention({ username, userId: undefined })
        setMentionInput("")
      }
    }
  }

  const handleLocationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleAddLocation()
    }
  }

  const handleProductKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleAddProduct()
    }
  }

  const handleMentionKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleAddMention()
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Instagram className="h-4 w-4 text-pink-500" />
          Instagram Options
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        
        {/* Location Tagging */}
        <Collapsible open={isLocationOpen} onOpenChange={setIsLocationOpen}>
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="h-auto p-0 font-normal text-sm">
                <div className="flex items-center gap-2">
                  {isLocationOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  <MapPin className="h-3.5 w-3.5 text-blue-500" />
                  <span>Add Location</span>
                </div>
              </Button>
            </CollapsibleTrigger>
            {location && (
              <Badge variant="secondary" className="text-xs">
                {location.name}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto w-auto p-0 ml-1 hover:bg-transparent"
                  onClick={() => onLocationChange(undefined)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            )}
          </div>
          <CollapsibleContent className="pt-2">
            <div className="flex gap-2">
              <Input
                placeholder="Search locations..."
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                onKeyDown={handleLocationKeyDown}
                className="text-sm h-8"
              />
              <Button size="sm" onClick={handleAddLocation} className="h-8 px-3">
                Add
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Tag a location to help people discover your post
            </p>
          </CollapsibleContent>
        </Collapsible>

        {/* Product Tagging */}
        <Collapsible open={isProductsOpen} onOpenChange={setIsProductsOpen}>
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="h-auto p-0 font-normal text-sm">
                <div className="flex items-center gap-2">
                  {isProductsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  <ShoppingBag className="h-3.5 w-3.5 text-green-500" />
                  <span>Product Tags</span>
                  {products.length > 0 && (
                    <Badge variant="secondary" className="text-xs ml-1">
                      {products.length}
                    </Badge>
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="pt-2">
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="Search products..."
                  value={productInput}
                  onChange={(e) => setProductInput(e.target.value)}
                  onKeyDown={handleProductKeyDown}
                  className="text-sm h-8"
                />
                <Button size="sm" onClick={handleAddProduct} className="h-8 px-3">
                  Add
                </Button>
              </div>
              {products.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {products.map((product) => (
                    <Badge key={product.id} variant="outline" className="text-xs">
                      {product.name}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto w-auto p-0 ml-1 hover:bg-transparent"
                        onClick={() => onRemoveProduct(product.id)}
                      >
                        <X className="h-2.5 w-2.5" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Tag products from your catalog to enable shopping
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* User Mentions */}
        <Collapsible open={isMentionsOpen} onOpenChange={setIsMentionsOpen}>
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="h-auto p-0 font-normal text-sm">
                <div className="flex items-center gap-2">
                  {isMentionsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  <AtSign className="h-3.5 w-3.5 text-purple-500" />
                  <span>Mentions</span>
                  {mentions.length > 0 && (
                    <Badge variant="secondary" className="text-xs ml-1">
                      {mentions.length}
                    </Badge>
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="pt-2">
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="@username"
                  value={mentionInput}
                  onChange={(e) => setMentionInput(e.target.value)}
                  onKeyDown={handleMentionKeyDown}
                  className="text-sm h-8"
                />
                <Button size="sm" onClick={handleAddMention} className="h-8 px-3">
                  Add
                </Button>
              </div>
              {mentions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {mentions.map((mention) => (
                    <Badge key={mention.username} variant="outline" className="text-xs">
                      @{mention.username}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto w-auto p-0 ml-1 hover:bg-transparent"
                        onClick={() => onRemoveMention(mention.username)}
                      >
                        <X className="h-2.5 w-2.5" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Tag other users to notify them about your post
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Alt Text for Accessibility */}
        <div className="space-y-2">
          <Label htmlFor="alt-text" className="text-xs font-medium flex items-center gap-1">
            Alt Text
            <span className="text-muted-foreground font-normal">(recommended)</span>
          </Label>
          <Textarea
            id="alt-text"
            placeholder="Describe your image for screen readers..."
            value={altText}
            onChange={(e) => onAltTextChange(e.target.value)}
            className="text-sm min-h-[60px] resize-none"
            maxLength={100}
          />
          <p className="text-xs text-muted-foreground">
            {altText.length}/100 characters - Helps make your content accessible
          </p>
        </div>

        {/* Story-specific options */}
        {isStoryMode && storyOptions && onStoryOptionsChange && (
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Story Settings</h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="hide-from-profile" className="text-xs">Hide from profile</Label>
                <Switch
                  id="hide-from-profile"
                  checked={storyOptions.hideFromProfile}
                  onCheckedChange={(checked) => 
                    onStoryOptionsChange({...storyOptions, hideFromProfile: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="close-friends" className="text-xs">Close friends only</Label>
                <Switch
                  id="close-friends"
                  checked={storyOptions.closeToFriends}
                  onCheckedChange={(checked) => 
                    onStoryOptionsChange({...storyOptions, closeToFriends: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="allow-replies" className="text-xs">Allow replies</Label>
                <Switch
                  id="allow-replies"
                  checked={storyOptions.allowReplies}
                  onCheckedChange={(checked) => 
                    onStoryOptionsChange({...storyOptions, allowReplies: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="allow-sharing" className="text-xs">Allow sharing</Label>
                <Switch
                  id="allow-sharing"
                  checked={storyOptions.allowSharing}
                  onCheckedChange={(checked) => 
                    onStoryOptionsChange({...storyOptions, allowSharing: checked})
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* Reels-specific options */}
        {isReelsMode && reelsOptions && onReelsOptionsChange && (
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Reels Settings</h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="share-to-feed" className="text-xs">Share to feed</Label>
                <Switch
                  id="share-to-feed"
                  checked={reelsOptions.shareToFeed}
                  onCheckedChange={(checked) => 
                    onReelsOptionsChange({...reelsOptions, shareToFeed: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="allow-comments-reels" className="text-xs">Allow comments</Label>
                <Switch
                  id="allow-comments-reels"
                  checked={reelsOptions.allowComments}
                  onCheckedChange={(checked) => 
                    onReelsOptionsChange({...reelsOptions, allowComments: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="allow-likes" className="text-xs">Allow likes</Label>
                <Switch
                  id="allow-likes"
                  checked={reelsOptions.allowLikes}
                  onCheckedChange={(checked) => 
                    onReelsOptionsChange({...reelsOptions, allowLikes: checked})
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="allow-remix" className="text-xs">Allow remix</Label>
                <Switch
                  id="allow-remix"
                  checked={reelsOptions.allowRemix}
                  onCheckedChange={(checked) => 
                    onReelsOptionsChange({...reelsOptions, allowRemix: checked})
                  }
                />
              </div>
            </div>
          </div>
        )}

      </CardContent>
    </Card>
  )
}