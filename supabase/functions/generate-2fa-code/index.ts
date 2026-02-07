// @ts-nocheck
// Supabase Edge Function: Generate and send 2FA code
// This function generates a 6-digit code, stores it with expiration, and sends email

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createHash } from 'https://deno.land/std@0.168.0/node/crypto.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const FROM_EMAIL = Deno.env.get('AUTH_EMAIL_FROM') || 'Security <no-reply@example.com>'
const ASYNC_EMAIL_DELIVERY = (Deno.env.get('ASYNC_2FA_EMAIL') ?? 'true').toLowerCase() !== 'false'

async function sendTwoFACodeEmail(email: string, code: string) {
  if (!RESEND_API_KEY) {
    console.log(`2FA Code for ${email}: ${code}`)
    return
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: email,
      subject: 'Your verification code',
      html: `<p>Your one-time verification code is <strong style="font-size:18px;">${code}</strong>.</p><p>This code expires in 10 minutes. If you did not request this code, please secure your account.</p>`,
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text()
    console.error('Failed to send email:', errorBody)
    throw new Error('Failed to send verification email')
  }
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, userId } = await req.json()

    if (!email || !userId) {
      return new Response(
        JSON.stringify({ error: 'Email and userId are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const now = new Date()
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000) // 10 minutes

    // Allow only one active code per user at a time to avoid spamming emails
    const { data: existingCode } = await supabase
      .from('twofa_codes')
      .select('id, created_at, expires_at')
      .eq('user_id', userId)
      .maybeSingle()

    if (existingCode) {
      const createdAt = new Date(existingCode.created_at)
      const expiry = new Date(existingCode.expires_at)
      const throttleWindowMs = 60 * 1000 // 60 seconds between sends

      if (now.getTime() - createdAt.getTime() < throttleWindowMs && expiry > now) {
        return new Response(
          JSON.stringify({
            error: 'CODE_THROTTLED',
            message: 'Please wait a moment before requesting another code.',
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }

    // Generate and hash 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const codeHash = createHash('sha256').update(code).digest('hex')

    const { error: dbError } = await supabase
      .from('twofa_codes')
      .upsert(
        {
          user_id: userId,
          email,
          code_hash: codeHash,
          expires_at: expiresAt.toISOString(),
          created_at: now.toISOString(),
        },
        { onConflict: 'user_id' }
      )

    if (dbError) {
      console.error('Database error:', dbError)
      return new Response(
        JSON.stringify({ error: 'Failed to store 2FA code' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const emailPromise = sendTwoFACodeEmail(email, code)

    if (!ASYNC_EMAIL_DELIVERY) {
      await emailPromise
    } else {
      emailPromise
        .then(() => console.log(`2FA email dispatched to ${email}`))
        .catch((err) => console.error('2FA email dispatch failed:', err))
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: ASYNC_EMAIL_DELIVERY ? 'Verification code queued for delivery' : 'Verification code sent',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

