import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request): Promise<Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const rootId = searchParams.get('root_generation_id')
  if (!rootId) return Response.json({ error: 'Missing root_generation_id' }, { status: 400 })

  // Walk the chain: fetch all generations where parent_generation_id traces back to rootId
  // We do this iteratively to avoid recursive SQL (max depth is small in practice)
  const chain: {
    generationId: string
    toneVariant: string
    responseText: string
    stratSummary: string
    stanceSummary: string | null
    complianceFlags: Record<string, boolean>
    scenarioClassification: Record<string, unknown>
  }[] = []

  let currentParentId = rootId

  for (let depth = 0; depth < 20; depth++) {
    const { data: gen } = await supabase
      .from('generations')
      .select('id, parent_tone_variant, stance_summary, scenario_classification')
      .eq('parent_generation_id', currentParentId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .single()

    if (!gen) break

    const { data: variant } = await supabase
      .from('generation_variants')
      .select('response_text, strategy_summary, compliance_flags, tone_variant')
      .eq('generation_id', gen.id)
      .single()

    if (!variant) break

    chain.push({
      generationId: gen.id,
      toneVariant: variant.tone_variant ?? gen.parent_tone_variant ?? 'firm',
      responseText: variant.response_text,
      stratSummary: variant.strategy_summary ?? '',
      stanceSummary: gen.stance_summary ?? null,
      complianceFlags: (variant.compliance_flags as Record<string, boolean>) ?? {},
      scenarioClassification: (gen.scenario_classification as Record<string, unknown>) ?? {},
    })

    currentParentId = gen.id
  }

  return Response.json({ chain })
}
