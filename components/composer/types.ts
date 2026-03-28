import {
  ACCEPTED_TYPES,
  ACCEPTED_ATTR,
  MAX_FILE_SIZE_MB,
  MAX_IMAGE_SIZE_MB,
  EMOJIS,
  platformInfo,
  PLATFORM_CHAR_LIMITS,
} from "@/lib/composerConfig"

// Re-export constants and config from lib/composerConfig for backward compatibility
export {
  ACCEPTED_TYPES,
  ACCEPTED_ATTR,
  MAX_FILE_SIZE_MB,
  MAX_IMAGE_SIZE_MB,
  EMOJIS,
  platformInfo,
  PLATFORM_CHAR_LIMITS,
}

// Re-export media utilities for backward compatibility
export { isVideo, isImage, formatBytes } from "@/utils/media"

// Re-export other constants for backward compatibility
export { MAX_FILE_SIZE_BYTES, MAX_IMAGE_SIZE_BYTES } from "@/lib/constants"

