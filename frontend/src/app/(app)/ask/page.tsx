'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import {
  Send, Loader2, BookOpen, Zap, Clock,
  Lightbulb, Globe, WifiOff, Sparkles,
} from 'lucide-react'
import toast from 'react-hot-toast'

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: any[]
  tokens_used?: number
  tokens_saved?: number
  cost_usd?: number
  latency_ms?: number
  follow_up_questions?: string[]
}

export default function AskPage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [selectedTextbook, setSelectedTextbook] = useState('')
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [language, setLanguage] = useState('en')
  const [lowBandwidth, setLowBandwidth] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.textbooks().then(setTextbooks).catch(() => {})
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleAsk(q?: string) {
    const queryText = q || question
    if (!queryText.trim() || !selectedTextbook) {
      toast.error(!selectedTextbook ? 'Select a textbook first' : 'Type a question')
      return
    }

    const userMsg: Message = { role: 'user', content: queryText }
    setMessages((prev) => [...prev, userMsg])
    setQuestion('')
    setLoading(true)

    try {
      const res = await api.ask({
        question: queryText,
        textbook_id: selectedTextbook,
        language,
        low_bandwidth: lowBandwidth,
      })

      const assistantMsg: Message = {
        role: 'assistant',
        content: res.answer,
        sources: res.sources,
        tokens_used: res.tokens_used,
        tokens_saved: res.tokens_saved,
        cost_usd: res.cost_usd,
        latency_ms: res.latency_ms,
        follow_up_questions: res.follow_up_questions,
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (err: any) {
      toast.error(err.message || 'Failed to get answer')
    } finally {
      setLoading(false)
    }
  }

  const languages = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'Hindi' },
    { code: 'ta', label: 'Tamil' },
    { code: 'te', label: 'Telugu' },
    { code: 'bn', label: 'Bengali' },
    { code: 'mr', label: 'Marathi' },
  ]

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      {/* header controls */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center gap-3 mb-4"
      >
        <h1 className="font-heading text-xl font-bold text-charcoal-700 dark:text-cream-100 mr-auto">
          Ask Your Textbook
        </h1>

        <div className="relative">
          <select
            value={selectedTextbook}
            onChange={(e) => setSelectedTextbook(e.target.value)}
            className="input-field pr-8 text-sm py-2 min-w-[180px]"
          >
            <option value="">Select textbook...</option>
            {textbooks.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>

        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="input-field text-sm py-2 w-28"
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>

        <button
          onClick={() => setLowBandwidth(!lowBandwidth)}
          className={`p-2 rounded-lg border transition-all duration-200 ${
            lowBandwidth
              ? 'bg-sage-100 dark:bg-sage-600/20 border-sage-300 dark:border-sage-600/40 text-sage-600 dark:text-sage-400'
              : 'bg-cream-50 dark:bg-dark-100 border-cream-300 dark:border-dark-400 text-charcoal-400 dark:text-charcoal-300'
          }`}
          title="Low Bandwidth Mode"
        >
          <WifiOff className="w-4 h-4" />
        </button>
      </motion.div>

      {/* messages area */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center h-full text-center"
          >
            <div className="w-20 h-20 rounded-3xl bg-sage-50 dark:bg-sage-600/15 flex items-center justify-center mb-5">
              <BookOpen className="w-10 h-10 text-sage-400 dark:text-sage-500" />
            </div>
            <h2 className="font-heading text-lg font-semibold text-charcoal-600 dark:text-charcoal-300 mb-2">
              Ask anything from your textbook
            </h2>
            <p className="text-sm text-charcoal-400 dark:text-charcoal-400 max-w-md">
              Select a textbook above and type your question below.
              Our AI will find the most relevant content and give you a clear explanation.
            </p>
            <div className="flex flex-wrap gap-2 mt-6 justify-center">
              {['What is photosynthesis?', 'Explain Newton\'s laws', 'Define osmosis'].map((q) => (
                <button
                  key={q}
                  onClick={() => { setQuestion(q) }}
                  className="px-4 py-2 text-xs rounded-full bg-cream-200 dark:bg-dark-300
                           text-charcoal-500 dark:text-charcoal-300 hover:bg-sage-100
                           dark:hover:bg-sage-600/20 transition-all duration-200
                           border border-cream-300 dark:border-dark-400"
                >
                  {q}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] ${
                msg.role === 'user'
                  ? 'bg-sage-500 text-white rounded-2xl rounded-br-md px-5 py-3 shadow-sm'
                  : 'card-solid p-5'
              }`}>
                {msg.role === 'assistant' ? (
                  <>
                    <div className="prose-answer text-charcoal-600 dark:text-charcoal-300 text-[15px] whitespace-pre-wrap">
                      {msg.content}
                    </div>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-cream-200 dark:border-dark-400">
                        <p className="text-xs font-medium text-charcoal-500 dark:text-charcoal-400 mb-2 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" /> Sources
                        </p>
                        <div className="space-y-1.5">
                          {msg.sources.map((s, j) => (
                            <div key={j} className="text-xs text-charcoal-400 dark:text-charcoal-400 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-sage-400 flex-shrink-0" />
                              <span>Chapter {s.chapter_number}: {s.chapter}</span>
                              <span className="px-1.5 py-0.5 bg-sage-50 dark:bg-sage-600/20 text-sage-600
                                             dark:text-sage-400 rounded text-[10px] font-medium">
                                {Math.round(s.relevance * 100)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {msg.tokens_used !== undefined && msg.tokens_used > 0 && (
                      <div className="mt-3 pt-3 border-t border-cream-200 dark:border-dark-400
                                    flex flex-wrap gap-3 text-xs text-charcoal-400 dark:text-charcoal-400">
                        <span className="flex items-center gap-1 px-2 py-1 bg-sage-50 dark:bg-sage-600/10 rounded-lg">
                          <Zap className="w-3 h-3 text-sage-500" /> {msg.tokens_saved} saved
                        </span>
                        <span className="flex items-center gap-1 px-2 py-1 bg-cream-100 dark:bg-dark-300 rounded-lg">
                          <Clock className="w-3 h-3" /> {msg.latency_ms?.toFixed(0)}ms
                        </span>
                        <span className="px-2 py-1 bg-cream-100 dark:bg-dark-300 rounded-lg">
                          ${msg.cost_usd?.toFixed(6)}
                        </span>
                      </div>
                    )}

                    {msg.follow_up_questions && msg.follow_up_questions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-cream-200 dark:border-dark-400">
                        <p className="text-xs font-medium text-charcoal-500 dark:text-charcoal-400 mb-2 flex items-center gap-1">
                          <Lightbulb className="w-3 h-3 text-clay-400" /> Follow-up questions
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {msg.follow_up_questions.map((fq, j) => (
                            <button
                              key={j}
                              onClick={() => handleAsk(fq)}
                              className="text-xs text-sage-600 dark:text-sage-400 hover:text-sage-700
                                       dark:hover:text-sage-300 px-3 py-1.5 rounded-lg
                                       bg-sage-50 dark:bg-sage-600/10 hover:bg-sage-100
                                       dark:hover:bg-sage-600/20 transition-all duration-200
                                       border border-sage-200/50 dark:border-sage-600/30"
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <span className="text-[15px]">{msg.content}</span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex justify-start">
            <div className="card-solid p-4 flex items-center gap-3">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-sage-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <span className="text-sm text-charcoal-400 dark:text-charcoal-300">Thinking...</span>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* input area */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="pt-4 border-t border-cream-200/60 dark:border-dark-400/40"
      >
        <form
          onSubmit={(e) => { e.preventDefault(); handleAsk() }}
          className="flex items-end gap-3"
        >
          <div className="flex-1">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleAsk()
                }
              }}
              placeholder="Ask a question about your textbook..."
              className="input-field resize-none min-h-[48px] max-h-32"
              rows={1}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="btn-primary p-3 disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </motion.div>
    </div>
  )
}
