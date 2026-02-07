// API route for confirming password reset with token
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { hashPassword } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { token, newPassword } = await request.json()

    if (!token || !newPassword) {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_FIELDS', message: 'Token and new password are required' } },
        { status: 400 }
      )
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 8 characters' } },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Verify token and reset password via edge function
    const { data, error } = await supabase.functions.invoke('confirm-password-reset', {
      body: { token, newPassword },
    })

    if (error || !data?.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: data?.message || 'Invalid or expired reset token',
          },
        },
        { status: 400 }
      )
    }

    // Password reset successful - session will be rotated automatically
    return NextResponse.json(
      {
        success: true,
        data: {
          message: 'Password reset successfully',
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Password reset confirm error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An error occurred during password reset',
        },
      },
      { status: 500 }
    )
  }
}

