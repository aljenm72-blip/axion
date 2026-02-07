// API route for changing email (authenticated user)
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 }
      )
    }

    const { newEmail, password } = await request.json()

    if (!newEmail || !password) {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_FIELDS', message: 'New email and password are required' } },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Verify password
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email!,
      password,
    })

    if (verifyError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_PASSWORD',
            message: 'Password is incorrect',
          },
        },
        { status: 401 }
      )
    }

    // Update email (this will rotate session automatically)
    const { error: updateError } = await supabase.auth.updateUser({
      email: newEmail,
    })

    if (updateError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UPDATE_FAILED',
            message: updateError.message || 'Failed to update email',
          },
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          message: 'Email update initiated. Please check your new email for confirmation.',
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Change email error:', error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An error occurred',
        },
      },
      { status: 500 }
    )
  }
}

