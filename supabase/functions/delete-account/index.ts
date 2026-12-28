import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders })
  }

  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  let serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!token) {
    return Response.json({ error: 'Authentication required' }, { status: 401, headers: corsHeaders })
  }

  if (!serviceRoleKey) {
    try {
      const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
      serviceRoleKey = secretKeys.default
    } catch {
      serviceRoleKey = undefined
    }
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: 'Account deletion is not configured' }, { status: 503, headers: corsHeaders })
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: { user }, error: userError } = await admin.auth.getUser(token)

  if (userError || !user || user.role === 'anon' || user.role === 'service_role') {
    return Response.json({ error: 'Authentication required' }, { status: 401, headers: corsHeaders })
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id)
  if (deleteError) {
    return Response.json({ error: 'Could not delete account data' }, { status: 500, headers: corsHeaders })
  }

  return Response.json({ deleted: true }, { headers: corsHeaders })
})