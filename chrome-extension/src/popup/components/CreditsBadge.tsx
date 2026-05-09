interface Props {
  credits: number | null
}

export function CreditsBadge({ credits }: Props) {
  if (credits === null) return null
  const low = credits <= 2
  return (
    <span className={`credits-badge ${low ? 'credits-badge--low' : ''}`}>
      {credits} {credits === 1 ? 'reply' : 'replies'} left
    </span>
  )
}
