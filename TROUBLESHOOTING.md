# Troubleshooting: "Failed to send verification code" Error

## What This Error Means

This error occurs when the system cannot generate or send the 2FA verification code during login. The error happens at line 68-84 in `app/api/auth/login/route.ts` when calling the Supabase edge function `generate-2fa-code`.

## Common Causes & Solutions

### 1. **Edge Function Not Deployed**

**Problem**: The `generate-2fa-code` edge function hasn't been deployed to Supabase.

**Solution**:
```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref your-project-ref

# Deploy the function
supabase functions deploy generate-2fa-code
```

### 2. **Database Table Missing**

**Problem**: The `twofa_codes` table doesn't exist in your Supabase database.

**Solution**: Run the migration SQL in Supabase SQL Editor:
```sql
-- See supabase/migrations/001_auth_tables.sql
CREATE TABLE IF NOT EXISTS twofa_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_twofa_email ON twofa_codes(email);
CREATE INDEX IF NOT EXISTS idx_twofa_expires ON twofa_codes(expires_at);
```

### 3. **Missing Environment Variables**

**Problem**: Edge function needs `SUPABASE_SERVICE_ROLE_KEY` environment variable.

**Solution**: 
1. Go to Supabase Dashboard → Project Settings → API
2. Copy the `service_role` key (keep it secret!)
3. Set it in Supabase Edge Function secrets:
```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

Or set it in Supabase Dashboard → Edge Functions → Settings → Secrets

### 4. **Edge Function Permissions**

**Problem**: The edge function doesn't have permission to write to the database.

**Solution**: Ensure the edge function uses the service role key (not anon key) and has proper RLS policies or bypasses RLS for the `twofa_codes` table.

### 5. **Client-Side Environment Variables**

**Problem**: Client-side code trying to use server-only env vars.

**Solution**: Ensure `.env.local` has:
```env
# Client-side (must have NEXT_PUBLIC_ prefix)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# Server-side only
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_API_KEY=your_service_role_key
```

## How to Debug

1. **Check Server Logs**: Look at your Next.js server console for detailed error messages.

2. **Check Supabase Edge Function Logs**:
   - Go to Supabase Dashboard → Edge Functions → `generate-2fa-code` → Logs
   - Look for errors or exceptions

3. **Test Edge Function Directly**:
   ```bash
   # Test locally
   supabase functions serve generate-2fa-code
   
   # Then test with curl
   curl -X POST http://localhost:54321/functions/v1/generate-2fa-code \
     -H "Authorization: Bearer YOUR_ANON_KEY" \
     -H "Content-Type: application/json" \
     -d '{"email":"test@example.com","userId":"user-id-here"}'
   ```

4. **Check Database Connection**: Verify the edge function can connect to your database by checking the Supabase dashboard.

## Quick Fix Checklist

- [ ] Edge function `generate-2fa-code` is deployed
- [ ] Database table `twofa_codes` exists
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set in edge function secrets
- [ ] Environment variables are correctly set in `.env.local`
- [ ] Client-side code uses `NEXT_PUBLIC_` prefixed variables
- [ ] Check Supabase dashboard for any service issues

## Temporary Workaround

If you need to test the login flow without email, you can temporarily modify the edge function to log the code to console (it already does this). Check your Supabase edge function logs to see the generated code.

