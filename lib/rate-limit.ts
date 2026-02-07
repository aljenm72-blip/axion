// Rate limiting utility
// Stores attempts in memory (in production, use Redis or similar)

interface RateLimitEntry {
  attempts: number
  firstAttempt: number
  lockedUntil?: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()

// Clean up old entries every 30 minutes
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of rateLimitStore.entries()) {
    // Remove entries older than 1 hour
    if (now - entry.firstAttempt > 60 * 60 * 1000) {
      rateLimitStore.delete(key)
    }
  }
}, 30 * 60 * 1000)

/**
 * Check rate limit for login attempts
 * @param ip - IP address
 * @returns { allowed: boolean, remainingAttempts: number, lockUntil?: number }
 */
export function checkRateLimit(ip: string): {
  allowed: boolean
  remainingAttempts: number
  lockUntil?: number
} {
  const now = Date.now()
  const entry = rateLimitStore.get(ip)

  // If locked, check if lock has expired
  if (entry?.lockedUntil && now < entry.lockedUntil) {
    return {
      allowed: false,
      remainingAttempts: 0,
      lockUntil: entry.lockedUntil,
    }
  }

  // If lock expired, reset
  if (entry?.lockedUntil && now >= entry.lockedUntil) {
    rateLimitStore.delete(ip)
  }

  // Get or create entry
  const currentEntry = rateLimitStore.get(ip) || {
    attempts: 0,
    firstAttempt: now,
  }

  // Check if 15 minutes have passed since first attempt
  if (now - currentEntry.firstAttempt > 15 * 60 * 1000) {
    // Reset the window
    currentEntry.attempts = 0
    currentEntry.firstAttempt = now
    currentEntry.lockedUntil = undefined
  }

  // Check if max attempts reached
  if (currentEntry.attempts >= 5) {
    // Lock for 5 minutes
    const lockUntil = now + 5 * 60 * 1000
    currentEntry.lockedUntil = lockUntil
    rateLimitStore.set(ip, currentEntry)
    return {
      allowed: false,
      remainingAttempts: 0,
      lockUntil,
    }
  }

  return {
    allowed: true,
    remainingAttempts: 5 - currentEntry.attempts,
  }
}

/**
 * Record a failed login attempt
 */
export function recordFailedAttempt(ip: string): void {
  const now = Date.now()
  const entry = rateLimitStore.get(ip) || {
    attempts: 0,
    firstAttempt: now,
  }

  // Reset if 15 minutes passed
  if (now - entry.firstAttempt > 15 * 60 * 1000) {
    entry.attempts = 0
    entry.firstAttempt = now
    entry.lockedUntil = undefined
  }

  entry.attempts++
  rateLimitStore.set(ip, entry)
}

/**
 * Clear rate limit for an IP (on successful login)
 */
export function clearRateLimit(ip: string): void {
  rateLimitStore.delete(ip)
}

