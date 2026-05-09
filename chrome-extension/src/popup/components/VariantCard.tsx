import { CopyButton } from './CopyButton'

interface Variant {
  tone_variant: string
  response_text: string
  strategy_summary: string
}

interface Props {
  variant: Variant
}

const TONE_LABELS: Record<string, string> = {
  diplomatic: 'Diplomatic',
  firm: 'Firm',
  'boundary-setting': 'Boundary-setting',
  balanced: 'Balanced',
  assertive: 'Assertive',
}

export function VariantCard({ variant }: Props) {
  return (
    <div className="variant-card">
      <div className="variant-card__header">
        <span className="variant-card__tone">
          {TONE_LABELS[variant.tone_variant] ?? variant.tone_variant}
        </span>
      </div>
      <p className="variant-card__text">{variant.response_text}</p>
      <div className="variant-card__footer">
        <CopyButton text={variant.response_text} />
      </div>
    </div>
  )
}
