'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, MessageCircle, ClipboardList, BookOpen,
  Upload, BarChart3, User, Settings, CheckSquare,
  Award, Library, CalendarDays,
} from 'lucide-react'

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/ask', label: 'Ask Questions', icon: MessageCircle },
  { href: '/quiz', label: 'Quiz', icon: ClipboardList },
  { href: '/summaries', label: 'Summaries', icon: BookOpen },
  { href: '/textbooks', label: 'My Textbooks', icon: Library },
  { href: '/upload', label: 'Upload PDF', icon: Upload },
  { href: '/study-plan', label: 'Study Planner', icon: CalendarDays },
  { href: '/evaluate', label: 'Evaluate', icon: CheckSquare },
  { href: '/progress', label: 'Progress', icon: BarChart3 },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden lg:flex flex-col w-60 min-h-screen bg-white/50 dark:bg-dark-100/50
                     border-r border-cream-200/60 dark:border-dark-400/40 pt-20 px-3 pb-6
                     transition-colors duration-300">
      <div className="flex-1 space-y-0.5">
        {links.map((link) => {
          const isActive = pathname === link.href
          const Icon = link.icon
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                        transition-all duration-200
                        ${isActive
                          ? 'bg-sage-100 dark:bg-sage-600/30 text-sage-700 dark:text-sage-300 shadow-sm'
                          : 'text-charcoal-500 dark:text-charcoal-400 hover:bg-cream-100 dark:hover:bg-dark-300/50 hover:text-charcoal-600 dark:hover:text-charcoal-200'
                        }`}
            >
              <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-sage-600 dark:text-sage-400' : ''}`} />
              {link.label}
            </Link>
          )
        })}
      </div>

      {/* bottom decorative element */}
      <div className="mt-auto pt-4 px-3">
        <div className="p-4 rounded-xl bg-gradient-to-br from-sage-50 to-cream-100
                      dark:from-sage-600/20 dark:to-dark-300
                      border border-sage-100 dark:border-sage-600/30">
          <div className="flex items-center gap-2 mb-2">
            <Award className="w-4 h-4 text-sage-500 dark:text-sage-400" />
            <span className="text-xs font-semibold text-sage-600 dark:text-sage-400">Keep Going!</span>
          </div>
          <p className="text-xs text-charcoal-400 dark:text-charcoal-300 leading-relaxed">
            Every question brings you closer to mastery.
          </p>
        </div>
      </div>
    </aside>
  )
}
