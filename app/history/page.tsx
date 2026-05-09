import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Nav } from '@/components/Nav'
import { HistoryList } from '@/components/history/HistoryList'
import type { GenerationWithRegen } from '@/lib/types'
import Link from 'next/link'

export default async function HistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  const { data: generations } = await supabase
    .from('generations')
    .select('*, generation_variants(*, regeneration_requests(*))')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  const items = (generations ?? []) as GenerationWithRegen[]

  return (
    <div className="min-h-screen flex flex-col">
      <Nav isAuthenticated={true} activeRoute="/history" />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8">
        <div className="mb-7">
          <h1 className="font-display font-semibold text-2xl text-[var(--text-primary)]">History</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Your past generations and refinements.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">No generations yet.</p>
            <Link href="/app" className="text-sm font-medium text-[var(--accent)] underline">
              Generate your first reply →
            </Link>
          </div>
        ) : (
          <HistoryList items={items} />
        )}
      </main>
    </div>
  )
}
