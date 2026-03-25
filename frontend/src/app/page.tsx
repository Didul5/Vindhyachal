'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import {
  BookOpen, Brain, Zap, Globe, GraduationCap, Shield,
  MessageCircle, ClipboardList, BarChart3,
  ChevronRight, ArrowRight, Sparkles, DollarSign,
} from 'lucide-react'

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: 'easeOut' },
  }),
}

const features = [
  {
    icon: Brain,
    title: 'Smart Context Pruning',
    description: 'Only relevant textbook content reaches the AI. Save up to 85% on tokens.',
    color: 'text-sage-500 bg-sage-50 dark:bg-sage-600/20',
  },
  {
    icon: MessageCircle,
    title: 'Step-by-Step Explanations',
    description: 'Complex topics broken down into digestible pieces with real-world analogies.',
    color: 'text-clay-500 bg-clay-50 dark:bg-clay-500/20',
  },
  {
    icon: ClipboardList,
    title: 'Auto Quiz Generator',
    description: 'AI-generated quizzes from your textbook. Test yourself and track progress.',
    color: 'text-sage-500 bg-sage-50 dark:bg-sage-600/20',
  },
  {
    icon: Globe,
    title: 'Multilingual Support',
    description: 'Ask in Hindi, Tamil, or any language. Get answers you understand.',
    color: 'text-clay-500 bg-clay-50 dark:bg-clay-500/20',
  },
  {
    icon: GraduationCap,
    title: 'Answer Evaluation',
    description: 'Submit your answers and get detailed feedback with scores and improvement areas.',
    color: 'text-sage-500 bg-sage-50 dark:bg-sage-600/20',
  },
  {
    icon: Zap,
    title: 'Low Bandwidth Mode',
    description: 'Optimized for slow connections. Every byte counts in rural India.',
    color: 'text-clay-500 bg-clay-50 dark:bg-clay-500/20',
  },
  {
    icon: BarChart3,
    title: 'Learning Dashboard',
    description: 'Track streaks, earn badges, collect XP. Learning should feel rewarding.',
    color: 'text-sage-500 bg-sage-50 dark:bg-sage-600/20',
  },
  {
    icon: Shield,
    title: 'Scanned PDF Support',
    description: 'Even old, scanned textbooks work. OCR extracts text from any page.',
    color: 'text-clay-500 bg-clay-50 dark:bg-clay-500/20',
  },
]

const howItWorks = [
  {
    step: '01',
    title: 'Upload Your Textbook',
    description: 'Upload any PDF — regular or scanned. Our OCR handles both.',
  },
  {
    step: '02',
    title: 'AI Processes & Indexes',
    description: 'Chapters detected, content chunked, embeddings generated. All automatic.',
  },
  {
    step: '03',
    title: 'Ask Anything',
    description: 'Type or speak your question. Context pruning finds exactly what\'s relevant.',
  },
  {
    step: '04',
    title: 'Learn & Grow',
    description: 'Get clear answers, take quizzes, track progress. Education made personal.',
  },
]

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-cream-50 dark:bg-dark-200">
      <Navbar />

      {/* ── Hero Section ──────────────────────────────── */}
      <section className="relative pt-24 pb-20 overflow-hidden">
        {/* subtle gradient orbs */}
        <div className="absolute top-20 left-10 w-72 h-72 bg-sage-200/30 dark:bg-sage-600/20 rounded-full blur-3xl" />
        <div className="absolute top-40 right-10 w-96 h-96 bg-clay-100/30 dark:bg-clay-500/20 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-4xl mx-auto"
          >
            {/* badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full
                          bg-sage-50 dark:bg-sage-600/20 border border-sage-200/60 dark:border-sage-600/40 text-sage-600 dark:text-sage-400 text-sm mb-8">
              <Sparkles className="w-4 h-4" />
              AI-Powered Education for Everyone
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold
                         text-charcoal-700 dark:text-cream-100 leading-tight mb-6">
              Learn from any textbook,{' '}
              <span className="text-sage-500">intelligently</span>
            </h1>

            <p className="text-lg sm:text-xl text-charcoal-400 dark:text-charcoal-300 max-w-2xl mx-auto mb-10 leading-relaxed">
              Vindhyachal makes quality education accessible to every student in India.
              Upload your textbook, ask questions, and let AI be your personal tutor —
              at a fraction of the cost.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/signup" className="btn-primary text-base px-8 py-3.5 flex items-center gap-2">
                Start Learning Free
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link href="#how-it-works" className="btn-outline text-base px-8 py-3.5">
                See How It Works
              </Link>
            </div>
          </motion.div>

          {/* video / demo section */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-16 max-w-4xl mx-auto"
          >
            <div className="relative rounded-2xl overflow-hidden shadow-2xl shadow-charcoal-200/20 dark:shadow-none
                          border border-cream-200/60 dark:border-dark-400/40 aspect-video bg-charcoal-700">
              <video
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover opacity-90"
                poster=""
              >
                <source
                  src="/hero-video.mp4"
                  type="video/mp4"
                />
              </video>
              {/* overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal-700/60 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <p className="text-white/90 font-heading text-lg font-medium">
                  Education that reaches every corner
                </p>
                <p className="text-white/60 text-sm mt-1">
                  Powered by advanced AI with context pruning for minimal cost
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Features Grid ─────────────────────────────── */}
      <section className="py-24 bg-white/50 dark:bg-dark-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-100px' }}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeUp} custom={0}
              className="font-display text-3xl sm:text-4xl font-bold text-charcoal-700 dark:text-cream-100 mb-4">
              Everything you need to learn better
            </motion.h2>
            <motion.p variants={fadeUp} custom={1}
              className="text-charcoal-400 dark:text-charcoal-300 max-w-2xl mx-auto text-lg">
              From intelligent question-answering to gamified progress tracking —
              every feature designed for real students, real textbooks, real learning.
            </motion.p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="card p-6 group"
              >
                <div className={`w-11 h-11 rounded-xl ${feature.color} flex items-center justify-center mb-4
                             group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="w-5 h-5" />
                </div>
                <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100 mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-charcoal-400 dark:text-charcoal-300 leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ──────────────────────────────── */}
      <section id="how-it-works" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <motion.h2 variants={fadeUp} custom={0}
              className="font-display text-3xl sm:text-4xl font-bold text-charcoal-700 dark:text-cream-100 mb-4">
              Simple. Powerful. Accessible.
            </motion.h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {howItWorks.map((step, i) => (
              <motion.div
                key={step.step}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="relative text-center"
              >
                <div className="text-5xl font-display font-bold text-sage-200 dark:text-sage-600 mb-4">
                  {step.step}
                </div>
                <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100 mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-charcoal-400 dark:text-charcoal-300 leading-relaxed">
                  {step.description}
                </p>
                {i < howItWorks.length - 1 && (
                  <ChevronRight className="hidden md:block absolute top-8 -right-4 w-6 h-6 text-cream-400" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Cost Savings Section ──────────────────────── */}
      <section className="py-24 bg-gradient-to-br from-sage-50 to-cream-100 dark:from-dark-50 dark:to-dark-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="max-w-4xl mx-auto text-center"
          >
            <motion.div variants={fadeUp} custom={0}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full
                        bg-white/60 dark:bg-dark-50/60 border border-sage-200/60 dark:border-sage-600/40 text-sage-600 dark:text-sage-400 text-sm mb-8">
              <DollarSign className="w-4 h-4" />
              Cost Efficient
            </motion.div>

            <motion.h2 variants={fadeUp} custom={1}
              className="font-display text-3xl sm:text-4xl font-bold text-charcoal-700 dark:text-cream-100 mb-6">
              Save up to 85% on AI costs
            </motion.h2>

            <motion.p variants={fadeUp} custom={2}
              className="text-lg text-charcoal-400 dark:text-charcoal-300 mb-12 max-w-2xl mx-auto">
              Our context pruning engine sends only the relevant parts of your textbook
              to the AI — not the entire book. Less tokens = less cost = more learning.
            </motion.p>

            <motion.div variants={fadeUp} custom={3}
              className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="card-solid p-6">
                <div className="text-3xl font-bold text-sage-500 mb-1">85%</div>
                <div className="text-sm text-charcoal-400 dark:text-charcoal-300">Token Reduction</div>
              </div>
              <div className="card-solid p-6">
                <div className="text-3xl font-bold text-sage-500 mb-1">3x</div>
                <div className="text-sm text-charcoal-400 dark:text-charcoal-300">Faster Responses</div>
              </div>
              <div className="card-solid p-6">
                <div className="text-3xl font-bold text-sage-500 mb-1">$0.001</div>
                <div className="text-sm text-charcoal-400 dark:text-charcoal-300">Per Query Average</div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────── */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.h2 variants={fadeUp} custom={0}
              className="font-display text-3xl sm:text-4xl font-bold text-charcoal-700 dark:text-cream-100 mb-4">
              Ready to transform how you learn?
            </motion.h2>
            <motion.p variants={fadeUp} custom={1}
              className="text-lg text-charcoal-400 dark:text-charcoal-300 max-w-xl mx-auto mb-8">
              Join thousands of students using AI to understand their textbooks better.
              Free to start, always accessible.
            </motion.p>
            <motion.div variants={fadeUp} custom={2}>
              <Link href="/signup" className="btn-primary text-base px-10 py-4 inline-flex items-center gap-2">
                Get Started — It&apos;s Free
                <ArrowRight className="w-5 h-5" />
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────── */}
      <footer className="py-12 border-t border-cream-200/60 dark:border-dark-400/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-sage-500 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-white" />
              </div>
              <span className="font-heading font-semibold text-charcoal-600 dark:text-charcoal-300">Vindhyachal</span>
            </div>
            <p className="text-sm text-charcoal-400 dark:text-charcoal-300">
              Virtual Intelligence Network for Delivering Holistic Youth Academic &amp; Cognitive Help for Accelerated Learning
            </p>
          </div>
        </div>
      </footer>
    </main>
  )
}
