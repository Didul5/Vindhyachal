'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import {
  Library, BookOpen, ChevronDown, ChevronRight, Trash2, Loader2,
  FileText, Calendar, ScanLine, AlertTriangle, Eye,
} from 'lucide-react'
import toast from 'react-hot-toast'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.06, duration: 0.5 },
  }),
}

interface Chapter {
  id: string
  chapter_number: number
  title: string
  created_at: string
}

export default function TextbooksPage() {
  const [textbooks, setTextbooks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedBook, setExpandedBook] = useState<string | null>(null)
  const [chapters, setChapters] = useState<Record<string, Chapter[]>>({})
  const [loadingChapters, setLoadingChapters] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [viewingChapter, setViewingChapter] = useState<any>(null)
  const [loadingContent, setLoadingContent] = useState(false)

  useEffect(() => {
    loadTextbooks()
  }, [])

  async function loadTextbooks() {
    try {
      const books = await api.textbooks()
      setTextbooks(books)
    } catch {
      toast.error('Failed to load textbooks')
    } finally {
      setLoading(false)
    }
  }

  async function toggleBook(bookId: string) {
    if (expandedBook === bookId) {
      setExpandedBook(null)
      return
    }

    setExpandedBook(bookId)

    if (!chapters[bookId]) {
      setLoadingChapters(bookId)
      try {
        const chs = await api.chapters(bookId)
        setChapters((prev) => ({ ...prev, [bookId]: chs }))
      } catch {
        toast.error('Failed to load chapters')
      } finally {
        setLoadingChapters(null)
      }
    }
  }

  async function handleDelete(bookId: string) {
    setDeletingId(bookId)
    try {
      await api.deleteTextbook(bookId)
      setTextbooks((prev) => prev.filter((b) => b.id !== bookId))
      setConfirmDeleteId(null)
      toast.success('Textbook deleted')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  async function viewChapter(chapterId: string) {
    setLoadingContent(true)
    try {
      const content = await api.chapterContent(chapterId)
      setViewingChapter(content)
    } catch {
      toast.error('Failed to load chapter')
    } finally {
      setLoadingContent(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-3 border-sage-200 border-t-sage-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <motion.div initial="hidden" animate="visible">
        <motion.div variants={fadeUp} custom={0} className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">
              My Textbooks
            </h1>
            <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">
              {textbooks.length} textbook{textbooks.length !== 1 ? 's' : ''} uploaded
            </p>
          </div>
          <a href="/upload" className="btn-primary text-sm py-2.5 flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Upload New
          </a>
        </motion.div>
      </motion.div>

      {textbooks.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="card p-12 text-center">
          <Library className="w-14 h-14 text-cream-400 dark:text-dark-500 mx-auto mb-4" />
          <h3 className="font-heading font-semibold text-charcoal-600 dark:text-charcoal-300 mb-2">
            No textbooks yet
          </h3>
          <p className="text-sm text-charcoal-400 dark:text-charcoal-400 mb-6">
            Upload your first textbook to start learning with AI
          </p>
          <a href="/upload" className="btn-primary text-sm">Upload Textbook</a>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {textbooks.map((book, i) => (
            <motion.div
              key={book.id}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              custom={i + 1}
              className="card-solid overflow-hidden"
            >
              {/* book header */}
              <div className="flex items-center gap-4 p-5">
                <button
                  onClick={() => toggleBook(book.id)}
                  className="flex-1 flex items-center gap-4 text-left group"
                >
                  <div className="w-12 h-12 rounded-xl bg-sage-50 dark:bg-sage-600/20
                                flex items-center justify-center flex-shrink-0
                                group-hover:scale-105 transition-transform duration-300">
                    <BookOpen className="w-6 h-6 text-sage-500 dark:text-sage-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100
                                 truncate group-hover:text-sage-600 dark:group-hover:text-sage-400
                                 transition-colors">
                      {book.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 mt-1">
                      <span className="text-xs text-charcoal-400 dark:text-charcoal-300 flex items-center gap-1">
                        <FileText className="w-3 h-3" /> {book.total_chapters} chapters
                      </span>
                      <span className="text-xs text-charcoal-400 dark:text-charcoal-300 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(book.created_at).toLocaleDateString()}
                      </span>
                      {book.is_scanned && (
                        <span className="px-2 py-0.5 bg-clay-50 dark:bg-clay-500/20 text-clay-500
                                       dark:text-clay-400 rounded-full text-xs flex items-center gap-1">
                          <ScanLine className="w-3 h-3" /> OCR
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-charcoal-400 dark:text-charcoal-300
                    transition-transform duration-300 flex-shrink-0
                    ${expandedBook === book.id ? 'rotate-180' : ''}`} />
                </button>

                {/* delete button */}
                {confirmDeleteId === book.id ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleDelete(book.id)}
                      disabled={deletingId === book.id}
                      className="btn-danger flex items-center gap-1.5"
                    >
                      {deletingId === book.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-2 text-xs text-charcoal-500 dark:text-charcoal-300
                               hover:bg-cream-100 dark:hover:bg-dark-300 rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(book.id)}
                    className="p-2 text-charcoal-300 dark:text-charcoal-400 hover:text-red-500
                             dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10
                             transition-all duration-200 flex-shrink-0"
                    title="Delete textbook"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* chapters list */}
              <AnimatePresence>
                {expandedBook === book.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 border-t border-cream-200/60 dark:border-dark-400/40 pt-4">
                      {loadingChapters === book.id ? (
                        <div className="flex items-center gap-2 py-4 justify-center text-charcoal-400">
                          <Loader2 className="w-4 h-4 animate-spin" /> Loading chapters...
                        </div>
                      ) : chapters[book.id]?.length ? (
                        <div className="space-y-2">
                          {chapters[book.id].map((ch, ci) => (
                            <motion.button
                              key={ch.id}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: ci * 0.04 }}
                              onClick={() => viewChapter(ch.id)}
                              className="w-full flex items-center gap-3 p-3 rounded-xl
                                       bg-cream-50/50 dark:bg-dark-300/30
                                       hover:bg-sage-50 dark:hover:bg-sage-600/10
                                       border border-transparent hover:border-sage-200
                                       dark:hover:border-sage-600/30
                                       transition-all duration-200 text-left group"
                            >
                              <div className="w-8 h-8 rounded-lg bg-sage-100 dark:bg-sage-600/30
                                            flex items-center justify-center text-sage-600
                                            dark:text-sage-400 font-bold text-xs flex-shrink-0
                                            group-hover:scale-110 transition-transform">
                                {ch.chapter_number}
                              </div>
                              <span className="flex-1 text-sm text-charcoal-600 dark:text-charcoal-300
                                             font-medium truncate">
                                {ch.title}
                              </span>
                              <Eye className="w-4 h-4 text-charcoal-300 dark:text-charcoal-400
                                           group-hover:text-sage-500 dark:group-hover:text-sage-400
                                           transition-colors flex-shrink-0" />
                            </motion.button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-charcoal-400 dark:text-charcoal-300 text-center py-4">
                          No chapters found
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      )}

      {/* chapter content modal */}
      <AnimatePresence>
        {viewingChapter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={() => setViewingChapter(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-dark-50 rounded-2xl border border-cream-200 dark:border-dark-400
                       shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-cream-200 dark:border-dark-400">
                <div>
                  <h2 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100">
                    Chapter {viewingChapter.chapter_number}: {viewingChapter.title}
                  </h2>
                </div>
                <button
                  onClick={() => setViewingChapter(null)}
                  className="p-2 hover:bg-cream-100 dark:hover:bg-dark-300 rounded-lg transition-colors"
                >
                  <span className="text-charcoal-400 dark:text-charcoal-300 text-lg">&times;</span>
                </button>
              </div>
              <div className="p-5 overflow-y-auto max-h-[calc(80vh-80px)]">
                <div className="prose-answer text-sm text-charcoal-600 dark:text-charcoal-300
                              leading-relaxed whitespace-pre-wrap">
                  {viewingChapter.content}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {loadingContent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-50 rounded-2xl p-6 flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-sage-500" />
            <span className="text-charcoal-600 dark:text-charcoal-300">Loading chapter...</span>
          </div>
        </div>
      )}
    </div>
  )
}
