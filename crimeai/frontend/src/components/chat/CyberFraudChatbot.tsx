import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Send, ShieldAlert, X } from 'lucide-react'
import { api, getErrorMessage } from '@/services/api'
import { cn } from '@/utils'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  refused?: boolean
}

interface ChatResponse {
  reply: string
  refused: boolean
  model: string
}

const STARTER_PROMPTS = [
  'What immediate steps should be taken for a ₹7 Lakh UPI scam in Goa?',
  'How does a Digital Arrest scam work and which BNS sections apply?',
  'When should an officer issue a bank lien freeze via NCRP 1930?',
]

export default function CyberFraudChatbot() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hello! I am GoaTrail Cyber Guard (powered by Groq). Ask me anything about cyber fraud, UPI/bank scams, NCRP 1930 freezes, or Goa cybercrime investigation. Off-topic questions are declined.',
    },
  ])
  const scrollRef = useRef<HTMLDivElement>(null)

  const statusQuery = useQuery({
    queryKey: ['cyber-chat-status'],
    queryFn: () => api.get<{ enabled: boolean; model: string | null }>('/nlp/cyber-chat/status').then(({ data }) => data),
    staleTime: 60_000,
  })

  const chatMutation = useMutation({
    mutationFn: (payload: { message: string; history: { role: 'user' | 'assistant'; content: string }[] }) =>
      api.post<ChatResponse>('/nlp/cyber-chat', payload).then(({ data }) => data),
    onSuccess: (res) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, refused: res.refused }])
    },
    onError: (err) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: getErrorMessage(err), refused: true }])
    },
  })

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  const sendMessage = (text?: string) => {
    const trimmed = (text ?? input).trim()
    if (trimmed.length < 2 || chatMutation.isPending) return
    const history = messages.slice(-6).map(({ role, content }) => ({ role, content }))
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    if (!text) setInput('')
    chatMutation.mutate({ message: trimmed, history })
  }

  return (
    <div className="fixed bottom-4 right-4 z-[900]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-primary shadow-elevated rounded-full px-4 py-2.5 text-xs font-semibold gap-2"
          aria-label="Open Cyber Fraud Chatbot"
        >
          <ShieldAlert size={15} />
          Cyber Fraud AI
        </button>
      ) : (
        <section
          aria-label="GoaTrail Cyber Fraud Chatbot"
          className="glass-panel flex h-[480px] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border-default shadow-elevated"
        >
          <header className="flex items-center justify-between border-b border-border-subtle bg-bg-secondary px-4 py-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                <ShieldAlert size={14} className="text-accent-blue" />
                GoaTrail Cyber Guard
              </p>
              <p className="text-2xs text-text-muted">
                {statusQuery.data?.enabled
                  ? `Groq · ${statusQuery.data.model} · Cyber fraud only`
                  : 'Groq API key required in backend/.env'}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost p-1" aria-label="Close chatbot">
              <X size={15} />
            </button>
          </header>

          {statusQuery.data && !statusQuery.data.enabled && (
            <div className="border-b border-severity-medium/30 bg-severity-medium/10 px-3 py-2 text-2xs text-text-secondary">
              Add <code className="font-mono">GROQ_API_KEY=...</code> to <code className="font-mono">crimeai/backend/.env</code> to activate live Groq responses.
            </div>
          )}

          <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  'max-w-[88%] rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap',
                  m.role === 'user'
                    ? 'ml-auto bg-text-primary text-text-inverse'
                    : m.refused
                      ? 'border border-severity-medium/40 bg-severity-medium/10 text-text-primary'
                      : 'border border-border-subtle bg-bg-elevated text-text-primary',
                )}
              >
                {m.content}
              </div>
            ))}
            {chatMutation.isPending && (
              <div className="max-w-[75%] rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs text-text-muted">
                Checking cyber-fraud guidance…
              </div>
            )}
          </div>

          {messages.length === 1 && (
            <div className="flex flex-wrap gap-1 border-t border-border-subtle px-3 py-2">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="rounded-md border border-border-subtle bg-bg-primary px-2 py-1 text-left text-2xs text-text-secondary hover:border-accent-blue hover:text-text-primary"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage() }}
            className="flex items-center gap-2 border-t border-border-subtle bg-bg-secondary p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about cyber fraud, UPI scams, NCRP…"
              className="input flex-1 py-1.5 text-xs"
              maxLength={2000}
              aria-label="Cyber fraud question"
            />
            <button
              type="submit"
              disabled={chatMutation.isPending || input.trim().length < 2}
              className="btn-primary h-8 px-3 text-xs"
              aria-label="Send message"
            >
              <Send size={13} />
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
