"use client"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Tag, X } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface YouTubeOptionsProps {
  tags: string[]
  tagInput: string
  onTagInputChange: (v: string) => void
  onAddTag: () => void
  onRemoveTag: (tag: string) => void
  onTagKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
}

export function YouTubeOptions({
  tags, tagInput, onTagInputChange, onAddTag, onRemoveTag, onTagKeyDown,
}: YouTubeOptionsProps) {
  return (
    <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <PlatformIcon platform="youtube" size={15} />
        <span className="text-sm font-semibold text-red-600 dark:text-red-400">YouTube Options</span>
      </div>
      <div>
        <Label className="text-xs font-medium flex items-center gap-1 mb-2">
          <Tag className="h-3 w-3" />
          Tags
        </Label>
        <div className="flex gap-2">
          <Input
            value={tagInput}
            onChange={(e) => onTagInputChange(e.target.value)}
            onKeyDown={onTagKeyDown}
            placeholder="Add a tag and press Enter"
            className="flex-1 h-8 text-sm"
          />
          <Button type="button" variant="outline" size="sm" className="h-8" onClick={onAddTag}>
            Add
          </Button>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="flex items-center gap-1 pr-1 text-xs">
                {tag}
                <button onClick={() => onRemoveTag(tag)} className="ml-0.5 rounded-full hover:bg-muted">
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground mt-1.5">
          Up to 500 characters total. Separate with Enter or comma.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        YouTube requires a video file. Use the media area above to attach one.
      </p>
    </div>
  )
}
