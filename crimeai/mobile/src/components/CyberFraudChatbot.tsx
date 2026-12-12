import { type ComponentRef, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Send, ShieldAlert, X } from 'lucide-react-native'
import { COLORS } from '@/lib/theme'
import { chatApi, getErrorMessage } from '@/services'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  refused?: boolean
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
      content:
        'Hello! I am GoaTrail Cyber Guard (powered by Groq). Ask me anything about cyber fraud, UPI/bank scams, NCRP 1930 freezes, or Goa cybercrime investigation. Off-topic questions are declined.',
    },
  ])
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)

  const statusQuery = useQuery({
    queryKey: ['cyber-chat-status'],
    queryFn: chatApi.status,
    staleTime: 60_000,
  })

  const chatMutation = useMutation({
    mutationFn: (payload: { message: string; history: Array<{ role: 'user' | 'assistant'; content: string }> }) =>
      chatApi.send(payload.message, payload.history),
    onSuccess: (res) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, refused: res.refused }])
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80)
    },
    onError: (err) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: getErrorMessage(err), refused: true }])
    },
  })

  const sendMessage = (text?: string) => {
    const trimmed = (text ?? input).trim()
    if (trimmed.length < 2 || chatMutation.isPending) return
    const history = messages.slice(-6).map(({ role, content }) => ({ role, content }))
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    if (!text) setInput('')
    chatMutation.mutate({ message: trimmed, history })
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80)
  }

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.fab} accessibilityLabel="Open Cyber Fraud AI">
        <ShieldAlert size={16} color={COLORS.textInverse} />
        <Text style={styles.fabText}>Cyber AI</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <View style={styles.headerTitleRow}>
                  <ShieldAlert size={16} color={COLORS.accentBlue} />
                  <Text style={styles.headerTitle}>GoaTrail Cyber Guard</Text>
                </View>
                <Text style={styles.headerSub}>
                  {statusQuery.data?.enabled
                    ? `Groq · ${statusQuery.data.model} · Cyber fraud only`
                    : 'Set GROQ_API_KEY in backend/.env'}
                </Text>
              </View>
              <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={{ gap: 10, padding: 14 }}>
              {messages.map((m, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.bubble,
                    m.role === 'user'
                      ? styles.userBubble
                      : m.refused
                        ? styles.refusedBubble
                        : styles.botBubble,
                  ]}
                >
                  <Text style={[styles.bubbleText, m.role === 'user' && { color: COLORS.textInverse }]}>{m.content}</Text>
                </View>
              ))}
              {chatMutation.isPending && (
                <View style={[styles.bubble, styles.botBubble]}>
                  <Text style={[styles.bubbleText, { color: COLORS.textMuted }]}>
                    Checking cyber-fraud guidance…
                  </Text>
                </View>
              )}
            </ScrollView>

            {messages.length === 1 && (
              <View style={styles.starterWrap}>
                {STARTER_PROMPTS.map((q) => (
                  <Pressable key={q} onPress={() => sendMessage(q)} style={styles.starterChip}>
                    <Text style={styles.starterText}>{q}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.inputRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="Ask about cyber fraud, UPI scams, NCRP…"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                onSubmitEditing={() => sendMessage()}
                returnKeyType="send"
              />
              <Pressable
                onPress={() => sendMessage()}
                disabled={chatMutation.isPending || input.trim().length < 2}
                style={[styles.sendBtn, (chatMutation.isPending || input.trim().length < 2) && { opacity: 0.45 }]}
              >
                <Send size={16} color={COLORS.textInverse} />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 78,
    zIndex: 50,
    backgroundColor: COLORS.accentBlue,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { color: COLORS.textInverse, fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '82%',
    backgroundColor: COLORS.bgSecondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  headerSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  closeBtn: { padding: 6 },
  messages: { flex: 1 },
  bubble: {
    maxWidth: '88%',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  userBubble: { alignSelf: 'flex-end', backgroundColor: COLORS.accentBlue },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  refusedBubble: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(234, 179, 8, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.4)',
  },
  bubbleText: { color: COLORS.textPrimary, fontSize: 13, lineHeight: 19 },
  starterWrap: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  starterChip: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  starterText: { color: COLORS.textSecondary, fontSize: 11 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgPrimary,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.accentBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
