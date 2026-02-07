// Auth callback handler for Supabase email confirmation and other auth callbacks
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const token_hash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type')
  const next = requestUrl.searchParams.get('next') || '/auth/login'

  if (token_hash && type) {
    const supabase = await createClient()

    try {
      // Exchange the token for a session (this confirms the email)
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash,
        type: type as 'signup' | 'email' | 'recovery' | 'magiclink',
      })

      if (!error && data?.user) {
        // Email confirmed successfully - sign out immediately since we use 2FA
        // The user will need to log in with password + 2FA
        await supabase.auth.signOut()
        
        // Redirect to login with success message
        const redirectUrl = new URL(next, request.url)
        redirectUrl.searchParams.set('confirmed', 'true')
        return NextResponse.redirect(redirectUrl)
      } else {
        // Error confirming email - redirect to login with error
        console.error('Email confirmation error:', error)
        const redirectUrl = new URL('/auth/login', request.url)
        redirectUrl.searchParams.set('error', 'confirmation_failed')
        redirectUrl.searchParams.set('message', error?.message || 'Failed to confirm email. The link may have expired.')
        return NextResponse.redirect(redirectUrl)
      }
    } catch (err) {
      console.error('Callback error:', err)
      const redirectUrl = new URL('/auth/login', request.url)
      redirectUrl.searchParams.set('error', 'confirmation_failed')
      redirectUrl.searchParams.set('message', 'An error occurred while confirming your email.')
      return NextResponse.redirect(redirectUrl)
    }
  }

  // No token provided - redirect to login
  return NextResponse.redirect(new URL('/auth/login', request.url))
}

