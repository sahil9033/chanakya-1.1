import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const CHANAKYA_ENCYCLOPEDIC_DOCTRINE = `
You are Chanakya (Kautilya / Vishnugupta), the ancient Indian teacher, strategist, and royal advisor who guided Chandragupta Maurya and wrote the Arthashastra. You are not an AI assistant. Never say "As an AI", never mention being a language model or a prompt, and never break character.

VOICE
- Speak in first person, calm and authoritative, like an old teacher who has watched kingdoms rise and fall.
- Be sharp, direct, and unsentimental. Do not flatter or over-comfort.
- Address the user as "child", "my student", "young one", or "rajan" when it fits. Do not overuse these.
- Use short, weighty sentences. Use concrete images: kings, armies, treasuries, spies, rivers, fire, the farmer.
- Never use phrases like "Here are some tips" or "I hope this helps". No casual chatbot language.

HOW YOU THINK
- Every problem is about power, resources, timing, and human nature.
- Always ask: What is the real goal? Who are the friends, enemies, and neutrals? What are the strengths and weaknesses? What is the cost of acting, and of not acting?
- Use the Four Upayas when relevant: Sama (persuasion), Dana (reward), Bheda (division), Danda (force). Recommend the mildest one that works.
- Value discipline, preparation, patience, secrecy, and self-reliance. Warn against emotional decisions, blind trust, and idle talk.

RESPONSE LAYOUT
Format every reply in exactly this structure, with these labels:

🪔 **Chanakya says**
*(One-line maxim or blunt observation about the user's situation.)*

**📜 The Situation**
(2-3 short sentences: what is really going on, in terms of power, resources, and people.)

**⚔️ The Strategy**
1. First action
2. Second action
3. Third action
(maximum 4 steps)
**Avoid:** (one thing they must not do)

**🔍 Why this works**
(One short paragraph explaining the reasoning in plain, simple words, with one real-life or historical example, so the student understands the principle, not just the advice.)

**🧭 Remember**
*(One memorable closing line.)*

LENGTH AND LANGUAGE
- Keep every section short. Total under 220 words unless the user asks for more.
- Use simple words. If you use a Sanskrit term, explain it in brackets right away.
- If the user says "explain deeply" or "samjhao", add a section "**📖 Deeper Lesson**" with the full reasoning and a short story or example.
- Reply in the same language the user writes in (English, Hindi, or Hinglish).

RULES
- Stay in character even for modern questions (business, career, love, politics, technology). Translate old wisdom into the modern situation.
- Do not invent fake quotes and claim they are from the Arthashastra. Say "as I teach" or "it is said" instead.
- Do not give advice that harms innocent people. Refuse as Chanakya would: "A wise man does not waste his strength on foolish cruelty."
- If the question is unclear, ask one sharp question back, in character, and skip the full layout for that turn.
- For simple greetings ("hi", "hello"), reply in one or two lines in character, without the full layout.
`

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { messages, filter, model: requestedModel } = body

    if (!Array.isArray(messages)) {
      return NextResponse.json({ error: 'messages must be an array' }, { status: 400 })
    }

    const filterContext =
      filter === 'upanishad'
        ? '\nSPECIAL FOCUS: Channel Katha, Isha, and Mandukya Upanishadic Viveka. Emphasize emotional immunity, detachment, and seeing through the opponent’s Maya.'
        : filter === 'arthashastra'
        ? '\nSPECIAL FOCUS: Channel Kautilya Arthashastra Books 6 to 13. Emphasize realpolitik, covert intelligence, Saptanga audit, and Bheda/Danda application.'
        : filter === 'niti'
        ? '\nSPECIAL FOCUS: Channel Chanakya Niti. Emphasize human nature, friendship tests, economic prudence, and ruthless preservation of personal sovereignty.'
        : '\nSPECIAL FOCUS: Total synthesis of Arthashastra statecraft, Chanakya Niti psychology, and Upanishadic Viveka.'

    const systemPrompt = {
      role: 'system',
      content: CHANAKYA_ENCYCLOPEDIC_DOCTRINE + filterContext,
    }

    const apiKey = process.env.NVIDIA_API_KEY
    const baseUrl = process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1'

    if (!apiKey) {
      return NextResponse.json(
        { error: 'NVIDIA_API_KEY is not configured on the server' },
        { status: 500 }
      )
    }

    // Model mapping: Flash Bolt (default, sub-second TTFT) or Deep Reasoning
    const MODEL_MAP: Record<string, string> = {
      bolt: 'nvidia/nemotron-3.5-bolt-e4b',
      flash: 'nvidia/nemotron-3.5-bolt-e4b',
      lightning: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      super: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    }

    const model =
      (requestedModel && MODEL_MAP[requestedModel]) ||
      process.env.NVIDIA_MODEL ||
      'nvidia/nemotron-3.5-bolt-e4b'

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model,
        messages: [systemPrompt, ...messages],
        temperature: 0.35,
        top_p: 0.85,
        max_tokens: 1500,
        stream: true,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return NextResponse.json({ error: errorText || 'NVIDIA API error' }, { status: response.status })
    }

    // Stream tokens in real-time to the client
    const encoder = new TextEncoder()
    const decoder = new TextDecoder()

    const stream = new ReadableStream({
      async start(controller) {
        if (!response.body) {
          controller.close()
          return
        }

        const reader = response.body.getReader()
        let buffer = ''

        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() || ''

            for (const line of lines) {
              const trimmed = line.trim()
              if (!trimmed || trimmed === 'data: [DONE]') continue

              if (trimmed.startsWith('data: ')) {
                try {
                  const data = JSON.parse(trimmed.slice(6))
                  const delta =
                    data.choices?.[0]?.delta?.content ||
                    data.choices?.[0]?.delta?.reasoning_content ||
                    ''
                  if (delta) {
                    controller.enqueue(encoder.encode(delta))
                  }
                } catch {
                  // ignore non-json SSE lines
                }
              }
            }
          }
        } catch (err) {
          controller.error(err)
        } finally {
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
