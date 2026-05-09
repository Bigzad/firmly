import { GOALS, GoalId } from '../../lib/constants'

interface Props {
  value: GoalId
  onChange: (goal: GoalId) => void
}

export function GoalSelect({ value, onChange }: Props) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="goal-select">Goal</label>
      <select
        id="goal-select"
        className="field__select"
        value={value}
        onChange={e => onChange(e.target.value as GoalId)}
      >
        {GOALS.map(g => (
          <option key={g.id} value={g.id}>{g.label}</option>
        ))}
      </select>
    </div>
  )
}
