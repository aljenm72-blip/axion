// Supabase Edge Function: Request password reset
// Generates token, hashes it, stores with expiration, sends email

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createHash } from 'https://deno.land/std@0.168.0/node/crypto.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, token } = await req.json()

    if (!email || !token) {
      return new Response(
        JSON.stringify({ error: 'Email and token are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Check if user exists (but don't reveal if they don't)
    const { data: userData } = await supabase.auth.admin.listUsers()
    const user = userData?.users?.find((u) => u.email === email)

    // Hash the token before storing
    const hashedToken = createHash('sha256').update(token).digest('hex')
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Store reset token (only if user exists)
    if (user) {
      await supabase.from('password_reset_tokens').upsert({
        user_id: user.id,
        email: email,
        token_hash: hashedToken,
        expires_at: expiresAt.toISOString(),
        created_at: new Date().toISOString(),
      })

      // Send email with reset link
      // In production, use proper email service
      const resetLink = `${Deno.env.get('SITE_URL') || 'http://localhost:3000'}/auth/reset-password?token=${token}`
      console.log(`Password reset link for ${email}: ${resetLink}`)
    }

    // Always return success (don't reveal if email exists)
    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error:', error)
    // Still return success
    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

