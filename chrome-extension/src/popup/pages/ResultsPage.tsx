import { VariantCard } from '../components/VariantCard'

interface Variant {
  id?: string
  tone_variant: string
  response_text: string
  strategy_summary: string
}

interface Props {
  variants: Variant[]
  onBack: () => void
}

export function ResultsPage({ variants, onBack }: Props) {
  return (
    <div className="page results-page">
      <button onClick={onBack} className="back-btn">← Back</button>
      <div className="variants-list">
        {variants.map(v => (
          <VariantCard key={v.tone_variant} variant={v} />
        ))}
      </div>
    </div>
  )
}
