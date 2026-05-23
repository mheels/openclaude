import type * as undici from 'undici'
import { disableKeepAlive, getProxyFetchOptions } from '../../utils/proxy.js'

const RETRYABLE_FETCH_ERROR_PATTERN =
  /socket connection was closed unexpectedly|ECONNRESET|EPIPE|socket hang up|Connection reset by peer|fetch failed/i

export function isRetryableFetchError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false
  }
  if (error.name === 'AbortError') {
    return false
  }
  return RETRYABLE_FETCH_ERROR_PATTERN.test(error.message)
}

export async function fetchWithProxyRetry(
  input: string | URL | Request,
  init?: RequestInit,
  options?: {
    forAnthropicAPI?: boolean
    maxAttempts?: number
    /**
     * Optional scoped undici dispatcher for per-request transport behaviour
     * (e.g. IPv4-only DNS lookup). Only applied when no proxy dispatcher is
     * active — proxy environments let the proxy resolve hostnames.
     */
    dispatcher?: undici.Dispatcher
  },
): Promise<Response> {
  const maxAttempts = Math.max(1, options?.maxAttempts ?? 2)
  let lastError: unknown

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Fetch proxy options inside the loop so that changes from
      // disableKeepAlive() (called between retries) are picked up.
      const proxyOpts = getProxyFetchOptions({
        forAnthropicAPI: options?.forAnthropicAPI,
      })

      // Use the caller's scoped dispatcher only when the proxy layer did not
      // provide one. Proxy dispatchers handle DNS resolution through the
      // tunnel, so a custom lookup dispatcher is both unnecessary and would
      // conflict.
      const scopedDispatcher =
        !proxyOpts.dispatcher && options?.dispatcher
          ? { dispatcher: options.dispatcher }
          : {}

      return await fetch(input, {
        ...init,
        ...scopedDispatcher,
        ...proxyOpts,
      })
    } catch (error) {
      lastError = error
      if (attempt >= maxAttempts || !isRetryableFetchError(error)) {
        throw error
      }
      disableKeepAlive()
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Fetch failed without an error object')
}
