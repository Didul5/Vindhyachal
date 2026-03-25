'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import {
  Flame, Zap, Award, MessageCircle,
  Calendar, Target, TrendingUp,
} from 'lucide-react'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5 },
  }),
}

export default function ProgressPage() {
  const [progress, setProgress] = useState<any>(null)
  const [costs, setCosts] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [prog, costData] = await Promise.all([
          api.progress().catch(() => null),
          api.costAnalytics().catch(() => null),
        ])
        setProgress(prog)
        setCosts(costData)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-3 border-sage-200 border-t-sage-500 rounded-full animate-spin" />
      </div>
    )
  }

  const stats = [
    { icon: Flame, label: 'Study Streak', value: `${progress?.study_streak || 0} days`, color: 'text-clay-500 dark:text-clay-400 bg-clay-50 dark:bg-clay-500/15' },
    { icon: Zap, label: 'XP Points', value: `${progress?.xp_points || 0} XP`, color: 'text-sage-500 dark:text-sage-400 bg-sage-50 dark:bg-sage-600/15' },
    { icon: MessageCircle, label: 'Questions Asked', value: progress?.total_questions || 0, color: 'text-sage-600 dark:text-sage-400 bg-sage-50 dark:bg-sage-600/15' },
    { icon: Target, label: 'Quizzes Done', value: progress?.correct_answers || 0, color: 'text-clay-500 dark:text-clay-400 bg-clay-50 dark:bg-clay-500/15' },
  ]

  return (
    <div className="space-y-8">
      <motion.div initial="hidden" animate="visible">
        <motion.h1 variants={fadeUp} custom={0}
          className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">
          Learning Progress
        </motion.h1>
        <motion.p variants={fadeUp} custom={1} className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">
          Track your learning journey and achievements
        </motion.p>
      </motion.div>

      <motion.div initial="hidden" animate="visible"
        className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.label} variants={fadeUp} custom={i + 2}
            className="card-solid p-5 hover:scale-[1.02] transition-transform duration-300">
            <div className={`w-10 h-10 rounded-xl ${stat.color} flex items-center justify-center mb-3`}>
              <stat.icon className="w-5 h-5" />
            </div>
            <div className="text-xl font-bold text-charcoal-700 dark:text-cream-100">{stat.value}</div>
            <div className="text-xs text-charcoal-400 dark:text-charcoal-300 mt-0.5">{stat.label}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* activity chart */}
      <motion.div initial="hidden" animate="visible">
        <motion.h2 variants={fadeUp} custom={6}
          className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100 mb-4">
          Daily Activity
        </motion.h2>
        <motion.div variants={fadeUp} custom={7} className="card-solid p-6">
          {(() => {
            // Build a full 14-day timeline, filling gaps with 0
            const activityMap = new Map<string, number>()
            if (progress?.daily_activity) {
              for (const day of progress.daily_activity) {
                activityMap.set(day.date, day.queries)
              }
            }
            const days: { date: string; queries: number }[] = []
            const today = new Date()
            for (let i = 13; i >= 0; i--) {
              const d = new Date(today)
              d.setDate(d.getDate() - i)
              const key = d.toISOString().slice(0, 10)
              days.push({ date: key, queries: activityMap.get(key) || 0 })
            }
            const maxQueries = Math.max(...days.map((d) => d.queries), 1)
            const barMaxHeight = 120 // px

            return days.some((d) => d.queries > 0) ? (
              <div className="flex items-end gap-1.5" style={{ height: barMaxHeight + 32 }}>
                {days.map((day, i) => {
                  const barHeight = Math.max((day.queries / maxQueries) * barMaxHeight, day.queries > 0 ? 8 : 2)
                  const dateLabel = day.date.slice(5) // MM-DD
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center justify-end group" style={{ height: barMaxHeight + 32 }}>
                      {/* query count tooltip */}
                      <span className="text-[10px] text-charcoal-400 dark:text-charcoal-300 opacity-0 group-hover:opacity-100 transition-opacity mb-1 font-medium">
                        {day.queries}
                      </span>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: barHeight }}
                        transition={{ delay: i * 0.04, duration: 0.5, ease: 'easeOut' }}
                        className={`w-full rounded-t-md ${
                          day.queries > 0
                            ? 'bg-sage-400 dark:bg-sage-500 group-hover:bg-sage-500 dark:group-hover:bg-sage-400'
                            : 'bg-cream-200 dark:bg-dark-400'
                        } transition-colors`}
                      />
                      <span className="text-[9px] text-charcoal-300 dark:text-charcoal-500 mt-1.5 whitespace-nowrap">
                        {dateLabel}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-charcoal-400 dark:text-charcoal-300">
                <div className="text-center">
                  <Calendar className="w-8 h-8 mx-auto mb-2 text-cream-400 dark:text-dark-500" />
                  <p className="text-sm">Start asking questions to see your activity</p>
                </div>
              </div>
            )
          })()}
        </motion.div>
      </motion.div>

      {/* badges */}
      <motion.div initial="hidden" animate="visible">
        <motion.h2 variants={fadeUp} custom={8}
          className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100 mb-4">
          Badges Earned
        </motion.h2>
        {progress?.badges && progress.badges.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {progress.badges.map((badge: any, i: number) => (
              <motion.div key={badge.id} variants={fadeUp} custom={i + 9}
                className="card-solid p-5 text-center hover:scale-[1.03] transition-transform duration-300">
                <Award className="w-8 h-8 text-sage-500 dark:text-sage-400 mx-auto mb-2" />
                <h3 className="font-medium text-charcoal-700 dark:text-cream-100 text-sm">{badge.name}</h3>
                <p className="text-xs text-charcoal-400 dark:text-charcoal-300 mt-1">{badge.description}</p>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="card p-8 text-center">
            <Award className="w-10 h-10 text-cream-400 dark:text-dark-500 mx-auto mb-3" />
            <p className="text-charcoal-400 dark:text-charcoal-300 text-sm">No badges yet. Keep learning to earn them!</p>
          </div>
        )}
      </motion.div>

      {/* cost savings */}
      {costs && (
        <motion.div initial="hidden" animate="visible">
          <motion.h2 variants={fadeUp} custom={12}
            className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100 mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-sage-500" /> Cost Savings (Context Pruning)
          </motion.h2>
          <motion.div variants={fadeUp} custom={13}
            className="card-solid p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xl font-bold text-sage-500 dark:text-sage-400">{costs.total_queries}</div>
              <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Total Queries</div>
            </div>
            <div>
              <div className="text-xl font-bold text-sage-500 dark:text-sage-400">{costs.avg_token_reduction_pct}%</div>
              <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Avg Token Reduction</div>
            </div>
            <div>
              <div className="text-xl font-bold text-sage-500 dark:text-sage-400">${costs.total_cost_saved_usd?.toFixed(4)}</div>
              <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Total Saved</div>
            </div>
            <div>
              <div className="text-xl font-bold text-sage-500 dark:text-sage-400">
                {costs.total_pruned_tokens?.toLocaleString()}
              </div>
              <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Tokens Used</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
