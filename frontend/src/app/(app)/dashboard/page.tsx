'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import {
  MessageCircle, ClipboardList, BookOpen, Upload,
  Flame, Award, Zap, TrendingUp, ArrowRight, Library,
  CalendarDays, Trash2, Loader2,
} from 'lucide-react'
import toast from 'react-hot-toast'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5 },
  }),
}

const quickActions = [
  { href: '/ask', icon: MessageCircle, label: 'Ask a Question', color: 'bg-sage-50 dark:bg-sage-600/20 text-sage-600 dark:text-sage-400' },
  { href: '/quiz', icon: ClipboardList, label: 'Take a Quiz', color: 'bg-clay-50 dark:bg-clay-500/20 text-clay-500 dark:text-clay-400' },
  { href: '/summaries', icon: BookOpen, label: 'View Summaries', color: 'bg-sage-50 dark:bg-sage-600/20 text-sage-600 dark:text-sage-400' },
  { href: '/study-plan', icon: CalendarDays, label: 'Study Planner', color: 'bg-clay-50 dark:bg-clay-500/20 text-clay-500 dark:text-clay-400' },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const [progress, setProgress] = useState<any>(null)
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const [prog, books] = await Promise.all([
          api.progress().catch(() => null),
          api.textbooks().catch(() => []),
        ])
        setProgress(prog)
        setTextbooks(books)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  async function deleteTextbook(id: string) {
    setDeletingId(id)
    try {
      await api.deleteTextbook(id)
      setTextbooks((prev) => prev.filter((b) => b.id !== id))
      toast.success('Textbook deleted')
    } catch {
      toast.error('Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-8">
      {/* greeting */}
      <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal-700 dark:text-cream-100">
          {greeting()}{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name}` : ''}
        </h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 mt-1">Ready to learn something new today?</p>
      </motion.div>

      {/* stats row */}
      <motion.div
        initial="hidden" animate="visible"
        className="grid grid-cols-2 sm:grid-cols-4 gap-4"
      >
        {[
          { icon: Flame, label: 'Study Streak', value: progress?.study_streak || 0, suffix: ' days', color: 'text-clay-500 dark:text-clay-400' },
          { icon: Zap, label: 'XP Points', value: progress?.xp_points || 0, suffix: ' XP', color: 'text-sage-500 dark:text-sage-400' },
          { icon: MessageCircle, label: 'Questions', value: progress?.total_questions || 0, suffix: '', color: 'text-sage-600 dark:text-sage-400' },
          { icon: Award, label: 'Badges', value: progress?.badges?.length || 0, suffix: '', color: 'text-clay-500 dark:text-clay-400' },
        ].map((stat, i) => (
          <motion.div key={stat.label} variants={fadeUp} custom={i + 1}
            className="card p-5 group hover:scale-[1.02] transition-transform duration-300">
            <stat.icon className={`w-5 h-5 ${stat.color} mb-2 group-hover:scale-110 transition-transform duration-300`} />
            <div className="text-2xl font-bold text-charcoal-700 dark:text-cream-100">
              {stat.value}{stat.suffix}
            </div>
            <div className="text-xs text-charcoal-400 dark:text-charcoal-300 mt-0.5">{stat.label}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* quick actions */}
      <motion.div initial="hidden" animate="visible">
        <motion.h2 variants={fadeUp} custom={5}
          className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100 mb-4">
          Quick Actions
        </motion.h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {quickActions.map((action, i) => (
            <motion.div key={action.href} variants={fadeUp} custom={i + 6}>
              <Link href={action.href}
                className="card p-5 flex flex-col items-center text-center group cursor-pointer">
                <div className={`w-12 h-12 rounded-xl ${action.color} flex items-center justify-center mb-3
                             group-hover:scale-110 transition-transform duration-300`}>
                  <action.icon className="w-5 h-5" />
                </div>
                <span className="text-sm font-medium text-charcoal-600 dark:text-charcoal-300">
                  {action.label}
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* textbooks */}
      <motion.div initial="hidden" animate="visible">
        <motion.div variants={fadeUp} custom={10}
          className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-semibold text-charcoal-700 dark:text-cream-100">
            Your Textbooks
          </h2>
          <div className="flex items-center gap-3">
            <Link href="/textbooks" className="text-sm text-sage-600 dark:text-sage-400 hover:underline flex items-center gap-1">
              View All <Library className="w-3 h-3" />
            </Link>
            <Link href="/upload" className="text-sm text-sage-600 dark:text-sage-400 hover:underline flex items-center gap-1">
              Upload <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </motion.div>

        {textbooks.length === 0 ? (
          <motion.div variants={fadeUp} custom={11} className="card p-8 text-center">
            <BookOpen className="w-10 h-10 text-cream-400 dark:text-dark-500 mx-auto mb-3" />
            <p className="text-charcoal-400 dark:text-charcoal-300 mb-4">No textbooks uploaded yet</p>
            <Link href="/upload" className="btn-primary text-sm py-2">
              Upload Your First Textbook
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {textbooks.map((book, i) => (
              <motion.div key={book.id} variants={fadeUp} custom={i + 11}
                className="card p-5 group relative">
                <Link href="/textbooks" className="block">
                  <h3 className="font-medium text-charcoal-700 dark:text-cream-100 mb-1
                               group-hover:text-sage-600 dark:group-hover:text-sage-400 transition-colors pr-8">
                    {book.title}
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-charcoal-400 dark:text-charcoal-300">
                    <span>{book.total_chapters} chapters</span>
                    {book.is_scanned && (
                      <span className="px-2 py-0.5 bg-clay-50 dark:bg-clay-500/20 text-clay-500 dark:text-clay-400 rounded-full">
                        Scanned
                      </span>
                    )}
                  </div>
                </Link>
                <button
                  onClick={() => deleteTextbook(book.id)}
                  disabled={deletingId === book.id}
                  className="absolute top-4 right-4 p-1.5 text-charcoal-300 dark:text-charcoal-500
                           hover:text-red-500 dark:hover:text-red-400 rounded-lg
                           hover:bg-red-50 dark:hover:bg-red-500/10 transition-all opacity-0
                           group-hover:opacity-100"
                  title="Delete"
                >
                  {deletingId === book.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  )
}
