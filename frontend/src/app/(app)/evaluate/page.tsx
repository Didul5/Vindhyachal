'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import { CheckSquare, Loader2, Star, AlertTriangle, BookOpen, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'

export default function EvaluatePage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [selectedTextbook, setSelectedTextbook] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)

  useEffect(() => {
    api.textbooks().then(setTextbooks).catch(() => {})
  }, [])

  async function handleEvaluate() {
    if (!selectedTextbook || !question.trim() || !answer.trim()) {
      toast.error('Fill in all fields')
      return
    }
    setLoading(true)
    setResult(null)

    try {
      const res = await api.evaluate({
        question,
        student_answer: answer,
        textbook_id: selectedTextbook,
      })
      setResult(res)
    } catch (err: any) {
      toast.error(err.message || 'Evaluation failed')
    } finally {
      setLoading(false)
    }
  }

  function getScoreColor(score: number) {
    if (score >= 8) return 'text-sage-500 dark:text-sage-400'
    if (score >= 5) return 'text-clay-500 dark:text-clay-400'
    return 'text-charcoal-400 dark:text-charcoal-300'
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">Answer Evaluation</h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">
          Write your answer and get instant AI feedback
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card-solid p-6 space-y-5"
      >
        <div>
          <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Textbook</label>
          <select
            value={selectedTextbook}
            onChange={(e) => setSelectedTextbook(e.target.value)}
            className="input-field"
          >
            <option value="">Select textbook...</option>
            {textbooks.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Question</label>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="input-field"
            placeholder="Enter the question..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Your Answer</label>
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="input-field min-h-[120px] resize-y"
            placeholder="Write your answer here..."
          />
        </div>

        <button onClick={handleEvaluate} disabled={loading}
          className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60">
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Evaluating...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Evaluate My Answer</>
          )}
        </button>
      </motion.div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="card-solid p-6 text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.1 }}
                className={`text-5xl font-bold ${getScoreColor(result.score)} mb-2`}
              >
                {result.score}/10
              </motion.div>
              <div className="flex items-center justify-center gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < result.score
                        ? 'text-sage-400 fill-sage-400'
                        : 'text-cream-300 dark:text-dark-400'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="card-solid p-6">
              <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100 mb-3">Feedback</h3>
              <p className="text-sm text-charcoal-600 dark:text-charcoal-300 leading-relaxed whitespace-pre-wrap">
                {result.feedback}
              </p>
            </div>

            <div className="card-solid p-6 bg-sage-50/30 dark:bg-sage-600/5">
              <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100 mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sage-500 dark:text-sage-400" /> Correct Answer
              </h3>
              <p className="text-sm text-charcoal-600 dark:text-charcoal-300 leading-relaxed whitespace-pre-wrap">
                {result.correct_answer}
              </p>
            </div>

            {result.areas_to_improve?.length > 0 && (
              <div className="card-solid p-6">
                <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-clay-500 dark:text-clay-400" /> Areas to Improve
                </h3>
                <ul className="space-y-2">
                  {result.areas_to_improve.map((area: string, i: number) => (
                    <li key={i} className="text-sm text-charcoal-600 dark:text-charcoal-300 flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-clay-100 dark:bg-clay-500/20 text-clay-600
                                     dark:text-clay-400 flex items-center justify-center text-xs font-medium
                                     flex-shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      {area}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
