"use client"

import { useRef } from "react"
import Image from "next/image"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  SmilePlus, Hash, Image as ImageIcon, Cloud, HardDrive,
  Upload, Film, FileVideo, Plus, X, Lock,
} from "lucide-react"
import { EMOJIS, ACCEPTED_ATTR, platformInfo, isImage, isVideo, formatBytes, MAX_FILE_SIZE_BYTES, MAX_IMAGE_SIZE_BYTES } from "./types"
import type { Platform, MediaSource } from "@/types/social"

interface PostEditorProps {
  content: string
  onContentChange: (v: string) => void
  platformCaptions: Partial<Record<Platform, string>>
  onPlatformCaptionChange: (platform: Platform, value: string) => void
  activePlatformTab: Platform | null
  perPlatformMode: boolean
  mediaFiles: File[]
  onAddFiles: (files: File[]) => void
  onRemoveMedia: (index: number) => void
  isDragging: boolean
  onDragEnter: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  mediaSource: MediaSource
  onMediaSourceChange: (v: MediaSource) => void
  charCount: number
  maxChars: number
  canUpload: boolean
  planLoading: boolean
  emojiOpen: boolean
  onEmojiOpenChange: (open: boolean) => void
  onInsertEmoji: (emoji: string) => void
  onInsertHashtag: () => void
  onUpgradeUpload: () => void
  getObjectUrl: (file: File) => string
}

export function PostEditor({
  content, onContentChange,
  platformCaptions, onPlatformCaptionChange,
  activePlatformTab, perPlatformMode,
  mediaFiles, onAddFiles, onRemoveMedia,
  isDragging, onDragEnter, onDragOver, onDragLeave, onDrop,
  mediaSource, onMediaSourceChange,
  charCount, maxChars,
  canUpload, planLoading,
  emojiOpen, onEmojiOpenChange, onInsertEmoji, onInsertHashtag,
  onUpgradeUpload,
  getObjectUrl,
}: PostEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)

  const videoCount = mediaFiles.filter(isVideo).length
  const imageCount = mediaFiles.filter(isImage).length

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) onAddFiles(Array.from(e.target.files))
    e.target.value = ""
  }

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {perPlatformMode && activePlatformTab
          ? `${platformInfo[activePlatformTab]?.name} Caption`
          : "Your post"}
      </label>
      <div
        ref={dropZoneRef}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`relative rounded-lg border bg-background transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0 ${
          isDragging ? "border-primary border-dashed bg-primary/5 ring-2 ring-primary ring-offset-0" : ""
        }`}
      >
        {isDragging && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none rounded-lg">
            <Upload className="h-8 w-8 text-primary mb-2" />
            <p className="text-sm font-medium text-primary">Drop files to attach</p>
          </div>
        )}

        {perPlatformMode && activePlatformTab ? (
          <Textarea
            placeholder={`${platformInfo[activePlatformTab]?.name} caption (leave empty to use main caption)…`}
            value={platformCaptions[activePlatformTab] ?? ""}
            onChange={(e) => onPlatformCaptionChange(activePlatformTab, e.target.value)}
            className="min-h-[120px] resize-none border-0 shadow-none focus-visible:ring-0 text-sm rounded-none rounded-t-lg bg-transparent"
          />
        ) : (
          <Textarea
            placeholder="What's on your mind? Write something engaging…"
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            className="min-h-[160px] resize-none border-0 shadow-none focus-visible:ring-0 text-sm rounded-none rounded-t-lg bg-transparent"
          />
        )}

        {mediaFiles.length > 0 && (
          <div className="px-3 pb-2">
            <div className="flex gap-2 flex-wrap">
              {mediaFiles.map((file, index) => (
                <div key={index} className="relative group shrink-0">
                  {isImage(file) ? (
                    <div className="w-20 h-20 rounded-md overflow-hidden border bg-muted flex items-center justify-center">
                      <Image 
                        src={getObjectUrl(file)} 
                        alt={file.name} 
                        width={80} 
                        height={80} 
                        unoptimized 
                        className="max-w-full max-h-full object-contain" 
                      />
                    </div>
                  ) : isVideo(file) ? (
                    <div className="w-20 h-20 rounded-md overflow-hidden border bg-black relative">
                      <video src={getObjectUrl(file)} className="w-full h-full object-cover opacity-80" muted preload="metadata" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Film className="h-6 w-6 text-white drop-shadow" />
                      </div>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-md border bg-muted flex items-center justify-center">
                      <FileVideo className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-black/70 rounded-b-md px-1 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className={`text-[9px] truncate ${
                      file.size > (isImage(file) ? MAX_IMAGE_SIZE_BYTES : MAX_FILE_SIZE_BYTES) * 0.9 ? 'text-red-300' : 
                      file.size > (isImage(file) ? MAX_IMAGE_SIZE_BYTES : MAX_FILE_SIZE_BYTES) * 0.7 ? 'text-yellow-300' : 'text-white'
                    }`}>
                      {formatBytes(file.size)}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveMedia(index)}
                    className="absolute -top-1.5 -right-1.5 p-0.5 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-20 h-20 rounded-md border-2 border-dashed border-border hover:border-primary/60 hover:bg-accent/50 flex flex-col items-center justify-center gap-1 transition-colors shrink-0"
              >
                <Plus className="h-5 w-5 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">Add</span>
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              {imageCount > 0 && `${imageCount} image${imageCount > 1 ? "s" : ""}`}
              {imageCount > 0 && videoCount > 0 && " · "}
              {videoCount > 0 && `${videoCount} video${videoCount > 1 ? "s" : ""}`}
              {" attached"}
            </p>
          </div>
        )}

        {mediaFiles.length === 0 && (
          <div className="relative mx-3 mb-2">
            {!canUpload && !planLoading ? (
              <div
                onClick={onUpgradeUpload}
                className="rounded-md border-2 border-dashed border-border/40 bg-muted/30 cursor-pointer py-4 flex flex-col items-center gap-1.5"
              >
                <Lock className="h-5 w-5 text-muted-foreground/50" />
                <p className="text-xs text-muted-foreground/70 font-medium">Media uploads require Pro</p>
                <p className="text-[10px] text-blue-500 font-semibold">Upgrade to unlock →</p>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="rounded-md border-2 border-dashed border-border/60 hover:border-primary/40 hover:bg-accent/30 transition-colors cursor-pointer py-4 flex flex-col items-center gap-1.5"
              >
                <Upload className="h-5 w-5 text-muted-foreground/60" />
                <p className="text-xs text-muted-foreground">Drag & drop or click to add photos/videos</p>
                <p className="text-[10px] text-muted-foreground/60">JPG, PNG, GIF, WebP, MP4, MOV, AVI, WebM, MKV</p>
                <p className="text-[9px] text-muted-foreground/50">Max: {Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))}MB images, {Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))}MB videos</p>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between px-3 py-2 border-t">
          <div className="flex items-center gap-0.5">
            <Popover open={emojiOpen} onOpenChange={onEmojiOpenChange}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Insert emoji">
                  <SmilePlus className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-2" align="start">
                <div className="grid grid-cols-10 gap-0.5">
                  {EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => onInsertEmoji(emoji)}
                      className="text-lg h-7 w-7 flex items-center justify-center rounded hover:bg-accent transition-colors"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Insert hashtag" onClick={onInsertHashtag}>
              <Hash className="h-4 w-4" />
            </Button>

            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Attach media" onClick={() => fileInputRef.current?.click()}>
              <ImageIcon className="h-4 w-4" />
            </Button>

            <Select value={mediaSource} onValueChange={(v) => onMediaSourceChange(v as MediaSource)}>
              <SelectTrigger className="h-8 w-8 border-0 shadow-none p-0 text-muted-foreground hover:text-foreground [&>svg]:hidden focus:ring-0" title="Media source">
                <Cloud className="h-4 w-4" />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value="local">
                  <div className="flex items-center gap-2 text-xs"><HardDrive className="h-3.5 w-3.5" />Local Upload</div>
                </SelectItem>
                <SelectItem value="google-drive">
                  <div className="flex items-center gap-2 text-xs"><Cloud className="h-3.5 w-3.5" />Google Drive</div>
                </SelectItem>
                <SelectItem value="dropbox">
                  <div className="flex items-center gap-2 text-xs"><Cloud className="h-3.5 w-3.5" />Dropbox</div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <span className={`text-xs tabular-nums ${charCount > maxChars ? "text-destructive font-medium" : "text-muted-foreground"}`}>
            {charCount} / {maxChars}
          </span>
        </div>
      </div>

      <input ref={fileInputRef} type="file" multiple accept={ACCEPTED_ATTR} onChange={handleFileInput} className="hidden" />
    </div>
  )
}
