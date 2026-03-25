'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import {
  CalendarDays, Loader2, BookOpen, Clock, CheckCircle,
  Lightbulb, ChevronDown, Sparkles, Target,
} from 'lucide-react'
import toast from 'react-hot-toast'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.06, duration: 0.5 },
  }),
}

const activityIcons: Record<string, string> = {
  read: '📖',
  practice: '✏️',
  quiz: '📝',
  revise: '🔄',
  review: '👀',
  exercise: '💪',
}

export default function StudyPlanPage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [selectedTextbook, setSelectedTextbook] = useState('')
  const [numDays, setNumDays] = useState(7)
  const [loading, setLoading] = useState(false)
  const [plan, setPlan] = useState<any>(null)
  const [expandedDay, setExpandedDay] = useState<number | null>(null)
  const [completedDays, setCompletedDays] = useState<Set<number>>(new Set())

  useEffect(() => {
    api.textbooks().then(setTextbooks).catch(() => {})
  }, [])

  async function generatePlan() {
    if (!selectedTextbook) {
      toast.error('Select a textbook first')
      return
    }
    setLoading(true)
    setPlan(null)
    setCompletedDays(new Set())

    try {
      const res = await api.studyPlan({
        textbook_id: selectedTextbook,
        num_days: numDays,
      })
      setPlan(res)
      setExpandedDay(0)
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate plan')
    } finally {
      setLoading(false)
    }
  }

  function toggleDay(dayIndex: number) {
    setExpandedDay(expandedDay === dayIndex ? null : dayIndex)
  }

  function markDayComplete(dayNum: number) {
    setCompletedDays((prev) => {
      const next = new Set(prev)
      if (next.has(dayNum)) next.delete(dayNum)
      else next.add(dayNum)
      return next
    })
  }

  return (
    <div className="space-y-6">
      <motion.div initial="hidden" animate="visible">
        <motion.div variants={fadeUp} custom={0}>
          <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">
            Study Planner
          </h1>
          <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">
            Generate a personalized day-by-day study plan from your textbook
          </p>
        </motion.div>
      </motion.div>

      {/* config */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card-solid p-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
              Textbook
            </label>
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
            <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
              Duration
            </label>
            <select
              value={numDays}
              onChange={(e) => setNumDays(+e.target.value)}
              className="input-field"
            >
              {[3, 5, 7, 10, 14, 21, 30].map((n) => (
                <option key={n} value={n}>{n} days</option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={generatePlan}
          disabled={loading || !selectedTextbook}
          className="btn-primary mt-4 flex items-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Generating Plan...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate Study Plan</>
          )}
        </button>
      </motion.div>

      {/* generated plan */}
      <AnimatePresence>
        {plan && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* overview */}
            {plan.overview && (
              <div className="card-solid p-5 bg-sage-50/50 dark:bg-sage-600/10
                            border-sage-200 dark:border-sage-600/30">
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-4 h-4 text-sage-500 dark:text-sage-400" />
                  <span className="text-sm font-semibold text-sage-600 dark:text-sage-400">Strategy Overview</span>
                </div>
                <p className="text-sm text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
                  {plan.overview}
                </p>
              </div>
            )}

            {/* progress bar */}
            <div className="card-solid p-4">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-charcoal-500 dark:text-charcoal-400">Progress</span>
                <span className="font-medium text-sage-600 dark:text-sage-400">
                  {completedDays.size}/{plan.plan?.length || 0} days
                </span>
              </div>
              <div className="w-full h-2 bg-cream-200 dark:bg-dark-300 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sage-400 rounded-full progress-bar-fill"
                  style={{ width: `${plan.plan?.length ? (completedDays.size / plan.plan.length) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* day cards */}
            <div className="space-y-3">
              {plan.plan?.map((day: any, idx: number) => {
                const isCompleted = completedDays.has(day.day)
                const isExpanded = expandedDay === idx

                return (
                  <motion.div
                    key={day.day}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className={`card-solid overflow-hidden transition-all duration-300
                      ${isCompleted ? 'border-sage-300 dark:border-sage-600/50 bg-sage-50/30 dark:bg-sage-600/5' : ''}`}
                  >
                    <button
                      onClick={() => toggleDay(idx)}
                      className="w-full flex items-center gap-4 p-4 text-left
                               hover:bg-cream-50/50 dark:hover:bg-dark-300/30 transition-colors"
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold
                        flex-shrink-0 transition-colors duration-300
                        ${isCompleted
                          ? 'bg-sage-500 text-white'
                          : 'bg-cream-200 dark:bg-dark-300 text-charcoal-500 dark:text-charcoal-300'
                        }`}>
                        {isCompleted ? <CheckCircle className="w-5 h-5" /> : day.day}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-medium text-sm truncate transition-colors
                          ${isCompleted
                            ? 'text-sage-600 dark:text-sage-400 line-through'
                            : 'text-charcoal-700 dark:text-cream-100'
                          }`}>
                          Day {day.day}: {day.title}
                        </h3>
                        <div className="flex items-center gap-3 mt-0.5">
                          <span className="text-xs text-charcoal-400 dark:text-charcoal-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {day.duration_minutes} min
                          </span>
                          <span className="text-xs text-charcoal-400 dark:text-charcoal-400">
                            {day.activities?.length || 0} activities
                          </span>
                        </div>
                      </div>
                      <ChevronDown className={`w-4 h-4 text-charcoal-400 dark:text-charcoal-300
                        transition-transform duration-300 flex-shrink-0
                        ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-4 border-t border-cream-200/60 dark:border-dark-400/40 pt-3 space-y-3">
                            {/* topics */}
                            {day.topics?.length > 0 && (
                              <div>
                                <span className="text-xs font-medium text-charcoal-500 dark:text-charcoal-400 mb-1.5 block">
                                  Topics to Cover
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {day.topics.map((topic: string, ti: number) => (
                                    <span key={ti} className="px-2.5 py-1 bg-sage-50 dark:bg-sage-600/20
                                                             text-sage-600 dark:text-sage-400
                                                             rounded-lg text-xs font-medium">
                                      {topic}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* activities */}
                            {day.activities?.length > 0 && (
                              <div>
                                <span className="text-xs font-medium text-charcoal-500 dark:text-charcoal-400 mb-1.5 block">
                                  Activities
                                </span>
                                <div className="space-y-1.5">
                                  {day.activities.map((act: string, ai: number) => (
                                    <div key={ai} className="flex items-center gap-2 text-sm
                                                            text-charcoal-600 dark:text-charcoal-300">
                                      <span>{activityIcons[act.toLowerCase()] || '📌'}</span>
                                      <span className="capitalize">{act}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* tip */}
                            {day.tips && (
                              <div className="p-3 rounded-xl bg-cream-100/50 dark:bg-dark-300/30
                                            border border-cream-200/50 dark:border-dark-400/30">
                                <div className="flex items-start gap-2">
                                  <Lightbulb className="w-4 h-4 text-clay-400 mt-0.5 flex-shrink-0" />
                                  <p className="text-xs text-charcoal-500 dark:text-charcoal-400 leading-relaxed">
                                    {day.tips}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* mark complete */}
                            <button
                              onClick={() => markDayComplete(day.day)}
                              className={`text-sm font-medium flex items-center gap-2 px-4 py-2 rounded-xl
                                transition-all duration-200
                                ${isCompleted
                                  ? 'bg-sage-100 dark:bg-sage-600/20 text-sage-600 dark:text-sage-400'
                                  : 'bg-cream-100 dark:bg-dark-300 text-charcoal-500 dark:text-charcoal-300 hover:bg-sage-50 dark:hover:bg-sage-600/10'
                                }`}
                            >
                              <CheckCircle className="w-4 h-4" />
                              {isCompleted ? 'Completed' : 'Mark as Complete'}
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* empty state */}
      {!plan && !loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="card p-12 text-center"
        >
          <CalendarDays className="w-14 h-14 text-cream-400 dark:text-dark-500 mx-auto mb-4" />
          <h3 className="font-heading font-semibold text-charcoal-600 dark:text-charcoal-300 mb-2">
            Create Your Study Plan
          </h3>
          <p className="text-sm text-charcoal-400 dark:text-charcoal-400 max-w-md mx-auto">
            Select a textbook and choose how many days you want to study.
            Our AI will create a personalized chapter-by-chapter plan for you.
          </p>
        </motion.div>
      )}
    </div>
  )
}
