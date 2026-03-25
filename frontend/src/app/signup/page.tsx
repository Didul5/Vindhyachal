'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { motion } from 'framer-motion'
import { BookOpen, Mail, Lock, User, ArrowRight } from 'lucide-react'
import toast from 'react-hot-toast'

export default function SignupPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { signUp } = useAuth()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      await signUp(email, password, fullName)
      toast.success('Account created! Check your email to confirm.')
      router.push('/dashboard')
    } catch (err: any) {
      toast.error(err.message || 'Failed to create account')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
      {/* Video background */}
      <video autoPlay loop muted playsInline className="fixed inset-0 w-full h-full object-cover -z-20">
        <source src="/bg-video.mp4" type="video/mp4" />
      </video>
      <div className="fixed inset-0 bg-cream-50/80 dark:bg-dark-200/90 -z-10" />
      <div className="absolute top-20 right-20 w-80 h-80 bg-sage-100/40 dark:bg-sage-600/20 rounded-full blur-3xl" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-clay-100/30 dark:bg-clay-500/20 rounded-full blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-md"
      >
        <div className="card-solid p-8">
          <div className="flex items-center justify-center gap-2 mb-8">
            <div className="w-10 h-10 rounded-xl bg-sage-500 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="font-heading font-bold text-xl text-charcoal-700 dark:text-cream-100">Vindhyachal</span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100 text-center mb-2">
            Start learning today
          </h1>
          <p className="text-center text-charcoal-400 dark:text-charcoal-300 text-sm mb-8">
            Create your free account
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-300 dark:text-charcoal-500" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field pl-10"
                  placeholder="Your name"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-300 dark:text-charcoal-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-300 dark:text-charcoal-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10"
                  placeholder="Create a strong password"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-sm text-charcoal-400 dark:text-charcoal-300 mt-6">
            Already have an account?{' '}
            <Link href="/login" className="text-sage-600 dark:text-sage-400 font-medium hover:underline">
              Sign in
            </Link>
          </p>

          <div className="text-center mt-4">
            <Link href="/" className="text-xs text-charcoal-400 dark:text-charcoal-300 hover:text-sage-500 dark:hover:text-sage-400 transition-colors">
              &larr; Back to Home
            </Link>
          </div>
        </div>
      </motion.div>
    </main>
  )
}
