'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import {
  ClipboardList, ChevronRight, CheckCircle, XCircle,
  Trophy, RefreshCw, Loader2, Sparkles, Target,
} from 'lucide-react'
import toast from 'react-hot-toast'

interface Question {
  question: string
  options: string[]
  correct_answer: number
  explanation: string
  chapter: string
}

export default function QuizPage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [selectedTextbook, setSelectedTextbook] = useState('')
  const [numQuestions, setNumQuestions] = useState(5)
  const [difficulty, setDifficulty] = useState('medium')
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentQ, setCurrentQ] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [showExplanation, setShowExplanation] = useState(false)
  const [score, setScore] = useState(0)
  const [quizDone, setQuizDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const [quizStarted, setQuizStarted] = useState(false)

  useEffect(() => {
    api.textbooks().then(setTextbooks).catch(() => {})
  }, [])

  async function generateQuiz() {
    if (!selectedTextbook) {
      toast.error('Select a textbook first')
      return
    }
    setLoading(true)
    try {
      const res = await api.quiz({
        textbook_id: selectedTextbook,
        num_questions: numQuestions,
        difficulty,
      })
      setQuestions(res.questions)
      setCurrentQ(0)
      setScore(0)
      setQuizDone(false)
      setSelectedAnswer(null)
      setShowExplanation(false)
      setQuizStarted(true)
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate quiz')
    } finally {
      setLoading(false)
    }
  }

  function selectAnswer(idx: number) {
    if (selectedAnswer !== null) return
    setSelectedAnswer(idx)
    setShowExplanation(true)
    if (idx === questions[currentQ].correct_answer) {
      setScore((s) => s + 1)
    }
  }

  function nextQuestion() {
    if (currentQ + 1 >= questions.length) {
      setQuizDone(true)
    } else {
      setCurrentQ((c) => c + 1)
      setSelectedAnswer(null)
      setShowExplanation(false)
    }
  }

  const scorePct = questions.length ? Math.round((score / questions.length) * 100) : 0

  // setup screen
  if (!quizStarted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-lg mx-auto mt-8"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-sage-50 dark:bg-sage-600/15 flex items-center justify-center mx-auto mb-4">
            <ClipboardList className="w-8 h-8 text-sage-500 dark:text-sage-400" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100 mb-2">
            Auto Quiz Generator
          </h1>
          <p className="text-charcoal-400 dark:text-charcoal-300">
            Test your understanding with AI-generated questions
          </p>
        </div>

        <div className="card-solid p-6 space-y-5">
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Questions</label>
              <select value={numQuestions} onChange={(e) => setNumQuestions(+e.target.value)} className="input-field">
                {[3, 5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>{n} questions</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="input-field">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <button onClick={generateQuiz} disabled={loading}
            className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60">
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
            ) : (
              <><Sparkles className="w-4 h-4" /> Generate Quiz</>
            )}
          </button>
        </div>
      </motion.div>
    )
  }

  // quiz done screen
  if (quizDone) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="max-w-lg mx-auto mt-8 text-center">
        <div className="card-solid p-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.2 }}
          >
            <Trophy className={`w-20 h-20 mx-auto mb-4 ${
              scorePct >= 80 ? 'text-sage-500' : scorePct >= 50 ? 'text-clay-500' : 'text-charcoal-300 dark:text-charcoal-400'
            }`} />
          </motion.div>
          <h2 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100 mb-2">Quiz Complete!</h2>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="text-6xl font-bold text-sage-500 mb-2">{scorePct}%</div>
            <p className="text-charcoal-400 dark:text-charcoal-300 mb-6">{score} out of {questions.length} correct</p>
          </motion.div>

          {scorePct >= 80 ? (
            <p className="text-sage-600 dark:text-sage-400 font-medium mb-6">Excellent work! You really know this material.</p>
          ) : scorePct >= 50 ? (
            <p className="text-clay-500 dark:text-clay-400 font-medium mb-6">Good effort! Review the topics you missed.</p>
          ) : (
            <p className="text-charcoal-400 dark:text-charcoal-300 mb-6">Keep studying — you&apos;ll get there!</p>
          )}

          <div className="flex gap-3 justify-center">
            <button onClick={generateQuiz} className="btn-primary flex items-center gap-2">
              <RefreshCw className="w-4 h-4" /> New Quiz
            </button>
            <button onClick={() => setQuizStarted(false)} className="btn-secondary">
              Change Settings
            </button>
          </div>
        </div>
      </motion.div>
    )
  }

  // quiz question
  const q = questions[currentQ]

  return (
    <div className="max-w-2xl mx-auto mt-4">
      {/* progress bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-between mb-6"
      >
        <span className="text-sm text-charcoal-400 dark:text-charcoal-300">
          Question {currentQ + 1} of {questions.length}
        </span>
        <span className="text-sm font-medium text-sage-600 dark:text-sage-400 flex items-center gap-1">
          <Target className="w-4 h-4" /> Score: {score}
        </span>
      </motion.div>
      <div className="w-full h-2 bg-cream-200 dark:bg-dark-300 rounded-full mb-8 overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-sage-400 to-sage-500 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${((currentQ + 1) / questions.length) * 100}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQ}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
        >
          <div className="card-solid p-6 mb-6">
            {q.chapter && (
              <span className="text-xs text-charcoal-400 dark:text-charcoal-400 mb-2 block">From: {q.chapter}</span>
            )}
            <h2 className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100">
              {q.question}
            </h2>
          </div>

          <div className="space-y-3 mb-6">
            {q.options.map((opt, i) => {
              let style = 'card p-4 cursor-pointer border-2 border-transparent'
              if (selectedAnswer !== null) {
                if (i === q.correct_answer) {
                  style = 'card-solid p-4 border-2 border-sage-400 dark:border-sage-500 bg-sage-50 dark:bg-sage-600/15'
                } else if (i === selectedAnswer && i !== q.correct_answer) {
                  style = 'card-solid p-4 border-2 border-clay-400 dark:border-clay-500 bg-clay-50 dark:bg-clay-500/10'
                } else {
                  style = 'card p-4 opacity-50'
                }
              }

              return (
                <motion.button
                  key={i}
                  onClick={() => selectAnswer(i)}
                  className={`${style} w-full text-left flex items-center gap-3 transition-all`}
                  whileHover={selectedAnswer === null ? { scale: 1.01 } : {}}
                  whileTap={selectedAnswer === null ? { scale: 0.99 } : {}}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium
                    ${selectedAnswer !== null && i === q.correct_answer
                      ? 'bg-sage-500 text-white'
                      : selectedAnswer === i && i !== q.correct_answer
                        ? 'bg-clay-500 text-white'
                        : 'bg-cream-200 dark:bg-dark-300 text-charcoal-500 dark:text-charcoal-300'
                    }`}>
                    {String.fromCharCode(65 + i)}
                  </div>
                  <span className="text-charcoal-600 dark:text-charcoal-300 flex-1">{opt}</span>
                  {selectedAnswer !== null && i === q.correct_answer && (
                    <CheckCircle className="w-5 h-5 text-sage-500" />
                  )}
                  {selectedAnswer === i && i !== q.correct_answer && (
                    <XCircle className="w-5 h-5 text-clay-500" />
                  )}
                </motion.button>
              )
            })}
          </div>

          <AnimatePresence>
            {showExplanation && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="card-solid p-5 mb-6 bg-cream-100/50 dark:bg-dark-300/30"
              >
                <p className="text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1">Explanation:</p>
                <p className="text-sm text-charcoal-500 dark:text-charcoal-400 leading-relaxed">{q.explanation}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {selectedAnswer !== null && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={nextQuestion}
              className="btn-primary flex items-center gap-2 ml-auto"
            >
              {currentQ + 1 >= questions.length ? 'See Results' : 'Next Question'}
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
