import { TONES, ToneId } from '../../lib/constants'

interface Props {
  value: ToneId
  onChange: (tone: ToneId) => void
}

export function ToneChips({ value, onChange }: Props) {
  return (
    <div className="field">
      <label className="field__label">Tone</label>
      <div className="tone-chips">
        {TONES.map(t => (
          <button
            key={t.id}
            type="button"
            className={`tone-chip ${value === t.id ? 'tone-chip--active' : ''}`}
            onClick={() => onChange(t.id)}
            title={t.label}
          >
            {t.short}
          </button>
        ))}
      </div>
    </div>
  )
}
