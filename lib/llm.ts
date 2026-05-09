import Anthropic from '@anthropic-ai/sdk'
import { SYSTEM_PROMPT } from './prompt-builder'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function withTimeout<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('LLM timeout')), ms),
    ),
  ])
}

export async function callClaudeText(
  prompt: string,
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const { temperature = 0.2, maxTokens = 300 } = options

  const call = anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: maxTokens,
    temperature,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: prompt }],
  })

  const message = await withTimeout(call)

  const u = message.usage as typeof message.usage & {
    cache_creation_input_tokens?: number
    cache_read_input_tokens?: number
  }
  const inputCost =
    (u.input_tokens / 1_000_000) * 3 +
    ((u.cache_creation_input_tokens ?? 0) / 1_000_000) * 3.75 -
    ((u.cache_read_input_tokens ?? 0) / 1_000_000) * 2.7
  const outputCost = (u.output_tokens / 1_000_000) * 15
  console.log(
    `[tokens:pipeline] in=${u.input_tokens} out=${u.output_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} cost=$${(inputCost + outputCost).toFixed(5)}`,
  )

  return message.content
    .filter(b => b.type === 'text')
    .map(b => (b as { type: 'text'; text: string }).text)
    .join('')
}
