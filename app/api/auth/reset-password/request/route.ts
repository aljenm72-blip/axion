// API route for requesting password reset
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateToken } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_EMAIL', message: 'Email is required' } },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Generate reset token (32 bytes minimum)
    const resetToken = generateToken()

    // Call edge function to handle password reset request
    // This will hash the token, store it, and send email
    // Never reveal if email exists
    const { error } = await supabase.functions.invoke('request-password-reset', {
      body: { email, token: resetToken },
    })

    // Always return success message (don't reveal if email exists)
    return NextResponse.json(
      {
        success: true,
        data: {
          message: 'If an account exists with this email, a password reset link has been sent.',
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Password reset request error:', error)
    // Still return generic message
    return NextResponse.json(
      {
        success: true,
        data: {
          message: 'If an account exists with this email, a password reset link has been sent.',
        },
      },
      { status: 200 }
    )
  }
}

