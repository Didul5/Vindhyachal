'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import { BookOpen, ChevronDown, Loader2, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'

export default function SummariesPage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [selectedTextbook, setSelectedTextbook] = useState('')
  const [summaries, setSummaries] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [expandedChapter, setExpandedChapter] = useState<number | null>(null)

  useEffect(() => {
    api.textbooks().then(setTextbooks).catch(() => {})
  }, [])

  async function loadSummaries() {
    if (!selectedTextbook) {
      toast.error('Select a textbook first')
      return
    }
    setLoading(true)
    try {
      const res = await api.summaries({ textbook_id: selectedTextbook })
      setSummaries(res.summaries)
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate summaries')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">Chapter Summaries</h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">AI-generated summaries with key concepts highlighted</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-end gap-3"
      >
        <div className="flex-1 max-w-xs">
          <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Textbook</label>
          <select
            value={selectedTextbook}
            onChange={(e) => { setSelectedTextbook(e.target.value); setSummaries([]) }}
            className="input-field"
          >
            <option value="">Select textbook...</option>
            {textbooks.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>
        <button onClick={loadSummaries} disabled={loading || !selectedTextbook}
          className="btn-primary flex items-center gap-2 disabled:opacity-60">
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate</>
          )}
        </button>
      </motion.div>

      <div className="space-y-3">
        <AnimatePresence>
          {summaries.map((summary, i) => (
            <motion.div
              key={summary.chapter_id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="card-solid overflow-hidden"
            >
              <button
                onClick={() => setExpandedChapter(expandedChapter === i ? null : i)}
                className="w-full flex items-center justify-between p-5 text-left
                         hover:bg-cream-50/50 dark:hover:bg-dark-300/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sage-50 dark:bg-sage-600/20 flex items-center justify-center
                                text-sage-600 dark:text-sage-400 font-bold text-sm">
                    {summary.chapter_number}
                  </div>
                  <div>
                    <h3 className="font-medium text-charcoal-700 dark:text-cream-100">{summary.chapter_title}</h3>
                    <span className="text-xs text-charcoal-400 dark:text-charcoal-400">Chapter {summary.chapter_number}</span>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-charcoal-400 dark:text-charcoal-300 transition-transform duration-300
                  ${expandedChapter === i ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {expandedChapter === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="px-5 pb-5 pt-0">
                      <div className="prose-answer text-sm text-charcoal-600 dark:text-charcoal-300 leading-relaxed
                                    whitespace-pre-wrap bg-cream-50/50 dark:bg-dark-300/30 rounded-xl p-4
                                    border border-cream-200/40 dark:border-dark-400/30">
                        {summary.summary}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {summaries.length === 0 && !loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="card p-12 text-center"
        >
          <BookOpen className="w-14 h-14 text-cream-400 dark:text-dark-500 mx-auto mb-4" />
          <h3 className="font-heading font-semibold text-charcoal-600 dark:text-charcoal-300 mb-2">No summaries yet</h3>
          <p className="text-sm text-charcoal-400 dark:text-charcoal-400">Select a textbook and generate summaries to see them here</p>
        </motion.div>
      )}
    </div>
  )
}
