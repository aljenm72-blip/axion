// API route for user login (first step - email/password)
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getClientIP } from '@/lib/auth'
import { checkRateLimit, recordFailedAttempt, clearRateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    // Validate input
    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_FIELDS', message: 'Email and password are required' } },
        { status: 400 }
      )
    }

    // Rate limiting
    const ip = getClientIP(request)
    const rateLimit = checkRateLimit(ip)
    if (!rateLimit.allowed) {
      const lockMessage = rateLimit.lockUntil
        ? `Account locked. Try again after ${new Date(rateLimit.lockUntil).toLocaleTimeString()}`
        : 'Too many attempts. Please try again later.'
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: lockMessage,
          },
        },
        { status: 429 }
      )
    }

    const supabase = await createClient()

    // Verify email and password (this creates a session temporarily)
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    
    if (authError) {
      recordFailedAttempt(ip)
      // Log the actual error for debugging
      console.error('Login error:', {
        message: authError.message,
        status: authError.status,
        name: authError.name,
      })
      
      // Check for specific error types
      let errorCode = 'INVALID_CREDENTIALS'
      let errorMessage = 'Invalid email or password'
      
      if (authError.message?.includes('Email not confirmed') || 
          authError.message?.includes('email_not_confirmed') ||
          authError.message?.includes('Email address not confirmed')) {
        errorCode = 'EMAIL_NOT_CONFIRMED'
        errorMessage = 'Please confirm your email address before logging in. Check your inbox for the confirmation link.'
      } else if (authError.message?.includes('Invalid login credentials') ||
                 authError.message?.includes('invalid_credentials')) {
        errorCode = 'INVALID_CREDENTIALS'
        errorMessage = 'Invalid email or password'
      } else if (authError.message) {
        // Include the actual error message in development
        errorMessage = process.env.NODE_ENV === 'development' 
          ? authError.message 
          : 'Invalid email or password'
      }
      
      return NextResponse.json(
        {
          success: false,
          error: {
            code: errorCode,
            message: errorMessage,
            // Include details in development
            ...(process.env.NODE_ENV === 'development' && {
              details: authError.message,
              status: authError.status,
            }),
          },
        },
        { status: 401 }
      )
    }

    // Clear rate limit on successful password verification
    clearRateLimit(ip)

    // Store user ID temporarily for 2FA (we'll need it in verify-2fa)
    // Sign out immediately - session will be created after 2FA verification
    await supabase.auth.signOut()

    // Call edge function to generate and send 2FA code
    const { data: twoFAData, error: twoFAError } = await supabase.functions.invoke('generate-2fa-code', {
      body: { email, userId: authData.user.id },
    })

    if (twoFAError) {
      console.error('2FA code generation error:', twoFAError)
      // Log more details for debugging
      console.error('Error details:', JSON.stringify(twoFAError, null, 2))
      return NextResponse.json(
        {
          success: false,
          error: {
            code: '2FA_ERROR',
            message: twoFAError.message || 'Failed to send verification code. Please try again.',
            // Include more details in development
            ...(process.env.NODE_ENV === 'development' && { details: twoFAError.message }),
          },
        },
        { status: 500 }
      )
    }

    // Return success with user ID - user needs to verify 2FA code
    return NextResponse.json(
      {
        success: true,
        data: {
          requires2FA: true,
          userId: authData.user.id,
          message: 'Verification code sent to your email',
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An error occurred during login',
        },
      },
      { status: 500 }
    )
  }
}

