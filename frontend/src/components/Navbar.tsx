'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/components/ThemeProvider'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BookOpen, Menu, X, LogOut, User, LayoutDashboard, Moon, Sun,
} from 'lucide-react'

export default function Navbar() {
  const { user, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navLinks = user
    ? [
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { href: '/ask', label: 'Ask' },
        { href: '/quiz', label: 'Quiz' },
        { href: '/summaries', label: 'Summaries' },
        { href: '/upload', label: 'Upload' },
      ]
    : []

  return (
    <nav className="fixed top-0 inset-x-0 z-50 glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href={user ? '/dashboard' : '/'} className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-sage-500 flex items-center justify-center
                          group-hover:bg-sage-600 transition-colors">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="font-heading font-semibold text-lg text-charcoal-700 dark:text-cream-100">
              Vindhyachal
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3 py-2 text-sm text-charcoal-500 dark:text-charcoal-300 hover:text-sage-600
                         dark:hover:text-sage-400 rounded-lg hover:bg-sage-50 dark:hover:bg-sage-600/20
                         transition-all duration-200"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="hidden md:flex items-center gap-2">
            {/* Dark mode toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 text-charcoal-400 dark:text-charcoal-300 hover:text-sage-600
                       dark:hover:text-sage-400 rounded-lg hover:bg-sage-50 dark:hover:bg-sage-600/20
                       transition-all duration-300"
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              <motion.div
                key={theme}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </motion.div>
            </button>

            {user ? (
              <>
                <Link
                  href="/profile"
                  className="p-2 text-charcoal-400 dark:text-charcoal-300 hover:text-sage-600
                           dark:hover:text-sage-400 rounded-lg hover:bg-sage-50 dark:hover:bg-sage-600/20
                           transition-colors"
                >
                  <User className="w-5 h-5" />
                </Link>
                <button
                  onClick={() => signOut()}
                  className="p-2 text-charcoal-400 dark:text-charcoal-300 hover:text-clay-500
                           rounded-lg hover:bg-clay-50 dark:hover:bg-clay-500/20 transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-secondary text-sm py-2">
                  Log in
                </Link>
                <Link href="/signup" className="btn-primary text-sm py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 text-charcoal-500 dark:text-charcoal-300"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 text-charcoal-500 dark:text-charcoal-300"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden glass border-t border-cream-200/50 dark:border-dark-400/50"
          >
            <div className="px-4 py-3 space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 text-charcoal-600 dark:text-charcoal-300
                           hover:bg-sage-50 dark:hover:bg-sage-600/20 rounded-lg transition-colors"
                >
                  {link.label}
                </Link>
              ))}
              {user ? (
                <>
                  <Link href="/profile" onClick={() => setMobileOpen(false)}
                    className="block px-3 py-2.5 text-charcoal-600 dark:text-charcoal-300
                             hover:bg-sage-50 dark:hover:bg-sage-600/20 rounded-lg">
                    Profile
                  </Link>
                  <button
                    onClick={() => { signOut(); setMobileOpen(false) }}
                    className="block w-full text-left px-3 py-2.5 text-clay-500 hover:bg-clay-50
                             dark:hover:bg-clay-500/20 rounded-lg"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex gap-2 pt-2">
                  <Link href="/login" className="btn-secondary text-sm py-2 flex-1 text-center">
                    Log in
                  </Link>
                  <Link href="/signup" className="btn-primary text-sm py-2 flex-1 text-center">
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
