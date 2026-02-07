// API route for 2FA verification (second step of login)
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getClientIP } from '@/lib/auth'
import { checkRateLimit, recordFailedAttempt, clearRateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    const { email, code, userId, password } = await request.json()

    // Validate input
    if (!email || !code) {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_FIELDS', message: 'Email and code are required' } },
        { status: 400 }
      )
    }

    // Rate limiting
    const ip = getClientIP(request)
    const rateLimit = checkRateLimit(ip)
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many attempts. Please try again later.',
          },
        },
        { status: 429 }
      )
    }

    const supabase = await createClient()

    // Verify 2FA code via edge function
    const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-2fa-code', {
      body: { email, code },
    })

    if (verifyError || !verifyData?.valid) {
      recordFailedAttempt(ip)
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_CODE',
            message: verifyData?.message || 'Invalid or expired verification code',
          },
        },
        { status: 401 }
      )
    }

    // Code is valid - now create session by signing in again
    // We need password to sign in - it should be passed from frontend
    if (!password) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'MISSING_PASSWORD',
            message: 'Password is required for session creation',
          },
        },
        { status: 400 }
      )
    }

    const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (signInError || !authData.user) {
      recordFailedAttempt(ip)
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'SESSION_ERROR',
            message: 'Failed to create session',
          },
        },
        { status: 500 }
      )
    }

    // Clear rate limit on success
    clearRateLimit(ip)

    // Session is automatically created by Supabase via cookies
    // Return success
    return NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: authData.user.id,
            email: authData.user.email,
          },
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('2FA verification error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An error occurred during verification',
        },
      },
      { status: 500 }
    )
  }
}

