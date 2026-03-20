/**
 * Error handling utilities
 */

/**
 * Safely extract error message from unknown error type
 */
export function getErrorMessage(err: unknown, defaultMessage?: string): string {
  if (err instanceof Error) {
    return err.message
  }
  
  if (typeof err === 'string') {
    return err
  }
  
  if (err && typeof err === 'object' && 'message' in err) {
    return String(err.message)
  }
  
  return defaultMessage || 'An unknown error occurred'
}

/**
 * Create a standardized API error response
 */
export function createErrorResponse(
  err: unknown, 
  defaultMessage?: string,
  statusCode: number = 500
) {
  return {
    error: getErrorMessage(err, defaultMessage),
    status: statusCode
  }
}

/**
 * Handle async operations with error catching
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  defaultErrorMessage?: string
): Promise<{ data?: T; error?: string }> {
  try {
    const data = await operation()
    return { data }
  } catch (err) {
    return { error: getErrorMessage(err, defaultErrorMessage) }
  }
}