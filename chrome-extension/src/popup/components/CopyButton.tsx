import { useState } from 'react'

interface Props {
  text: string
}

export function CopyButton({ text }: Props) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className={`copy-btn ${copied ? 'copy-btn--copied' : ''}`}
    >
      {copied ? 'Ready to send' : 'Copy'}
    </button>
  )
}
