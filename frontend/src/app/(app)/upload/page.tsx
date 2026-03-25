'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import {
  Upload, FileText, CheckCircle, Loader2, BookOpen,
  Zap, Layers, Clock, ScanLine, ArrowRight,
} from 'lucide-react'
import toast from 'react-hot-toast'

interface ProgressEvent {
  step: string
  message: string
  text_length?: number
  chapters_found?: number
  current_chapter?: number
  total_chapters?: number
  chunks_in_chapter?: number
  total_chunks_so_far?: number
  current?: number
  total?: number
  // final result fields
  textbook_id?: string
  title?: string
  chunks_created?: number
  is_scanned?: boolean
  processing_time_ms?: number
}

const stepOrder = [
  'detecting', 'detected', 'extracting', 'extracted',
  'chapters', 'chapters_done', 'processing_chapter',
  'embedding', 'chapter_done', 'complete',
]

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [dragActive, setDragActive] = useState(false)
  const [progressEvents, setProgressEvents] = useState<ProgressEvent[]>([])
  const [currentStep, setCurrentStep] = useState('')

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true)
    else if (e.type === 'dragleave') setDragActive(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped?.type === 'application/pdf') {
      setFile(dropped)
      if (!title) setTitle(dropped.name.replace('.pdf', ''))
    } else {
      toast.error('Only PDF files are supported')
    }
  }, [title])

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0]
    if (selected) {
      setFile(selected)
      if (!title) setTitle(selected.name.replace('.pdf', ''))
    }
  }

  async function handleUpload() {
    if (!file) {
      toast.error('Select a PDF file first')
      return
    }
    setUploading(true)
    setResult(null)
    setProgressEvents([])
    setCurrentStep('')

    try {
      const finalResult = await api.uploadStream(
        file,
        title || 'Untitled Textbook',
        (data: ProgressEvent) => {
          setProgressEvents((prev) => {
            // collapse ocr_page events into one updating entry
            if (data.step === 'ocr_page') {
              const last = prev[prev.length - 1]
              if (last?.step === 'ocr_page') {
                return [...prev.slice(0, -1), data]
              }
            }
            return [...prev, data]
          })
          setCurrentStep(data.step)
          if (data.step === 'complete') {
            setResult(data)
          }
        }
      )

      if (finalResult) {
        toast.success('Textbook uploaded and processed!')
      }
    } catch (err: any) {
      toast.error(err.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  function getProgressPercent(): number {
    if (!currentStep) return 0
    // OCR page progress: map to 10-50% range
    if (currentStep === 'ocr_page' || currentStep === 'ocr_start' || currentStep === 'ocr_fallback') {
      const ocrEvent = progressEvents.filter(e => e.step === 'ocr_page').pop()
      if (ocrEvent?.current && ocrEvent?.total) {
        return Math.round(10 + (ocrEvent.current / ocrEvent.total) * 40)
      }
      return 15
    }
    const idx = stepOrder.indexOf(currentStep)
    if (idx < 0) return 50
    return Math.min(Math.round((idx / (stepOrder.length - 1)) * 100), 100)
  }

  function resetForm() {
    setFile(null)
    setTitle('')
    setResult(null)
    setProgressEvents([])
    setCurrentStep('')
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">
          Upload Textbook
        </h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">
          Upload a PDF and watch our AI process it in real-time
        </p>
      </motion.div>

      {/* drop zone */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300
            ${dragActive
              ? 'border-sage-400 bg-sage-50/50 dark:bg-sage-600/10'
              : file
                ? 'border-sage-300 dark:border-sage-600/40 bg-sage-50/30 dark:bg-sage-600/5'
                : 'border-cream-300 dark:border-dark-400 hover:border-sage-300 dark:hover:border-sage-600/40 hover:bg-cream-100/30 dark:hover:bg-dark-300/30'
            }`}
        >
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />

          <AnimatePresence mode="wait">
            {file ? (
              <motion.div key="file" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-sage-100 dark:bg-sage-600/20 flex items-center justify-center mb-3">
                  <FileText className="w-8 h-8 text-sage-500 dark:text-sage-400" />
                </div>
                <p className="font-medium text-charcoal-700 dark:text-cream-100">{file.name}</p>
                <p className="text-sm text-charcoal-400 dark:text-charcoal-300 mt-1">
                  {(file.size / (1024 * 1024)).toFixed(1)} MB
                </p>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-cream-200 dark:bg-dark-300 flex items-center justify-center mb-3">
                  <Upload className="w-8 h-8 text-cream-500 dark:text-charcoal-400" />
                </div>
                <p className="font-medium text-charcoal-600 dark:text-charcoal-300">Drop your PDF here</p>
                <p className="text-sm text-charcoal-400 dark:text-charcoal-400 mt-1">or click to browse</p>
                <p className="text-xs text-charcoal-300 dark:text-charcoal-500 mt-3">
                  Supports regular and scanned PDFs (up to 50MB)
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* title input */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <label className="block text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
          Textbook Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input-field"
          placeholder="e.g., NCERT Physics Class 12"
        />
      </motion.div>

      <motion.button
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        onClick={handleUpload}
        disabled={!file || uploading}
        className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {uploading ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
        ) : (
          <><Upload className="w-4 h-4" /> Upload &amp; Process</>
        )}
      </motion.button>

      {/* real-time progress */}
      <AnimatePresence>
        {uploading && progressEvents.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card-solid p-6 space-y-4"
          >
            {/* progress bar */}
            <div>
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-charcoal-500 dark:text-charcoal-400 font-medium">Processing</span>
                <span className="text-sage-500 font-semibold">{getProgressPercent()}%</span>
              </div>
              <div className="w-full h-2.5 bg-cream-200 dark:bg-dark-300 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-sage-400 to-sage-500 rounded-full"
                  animate={{ width: `${getProgressPercent()}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* progress log */}
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {progressEvents.map((event, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-2"
                >
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
                    ${event.step === 'complete'
                      ? 'bg-sage-500 text-white'
                      : i === progressEvents.length - 1
                        ? 'bg-sage-100 dark:bg-sage-600/30 text-sage-500'
                        : 'bg-cream-200 dark:bg-dark-300 text-charcoal-400 dark:text-charcoal-300'
                    }`}>
                    {event.step === 'complete' ? (
                      <CheckCircle className="w-3 h-3" />
                    ) : i === progressEvents.length - 1 ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <CheckCircle className="w-3 h-3" />
                    )}
                  </div>
                  <span className={`text-sm leading-relaxed
                    ${i === progressEvents.length - 1
                      ? 'text-charcoal-700 dark:text-cream-100 font-medium'
                      : 'text-charcoal-400 dark:text-charcoal-400'
                    }`}>
                    {event.message}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* result */}
      <AnimatePresence>
        {result && !uploading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card-solid p-6"
          >
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-sage-100 dark:bg-sage-600/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-sage-500" />
              </div>
              <div>
                <h3 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100">
                  Processing Complete
                </h3>
                <p className="text-xs text-charcoal-400 dark:text-charcoal-300">{result.title}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-cream-50 dark:bg-dark-300/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <BookOpen className="w-4 h-4 text-sage-500" />
                  <div className="text-2xl font-bold text-sage-500">{result.chapters_found}</div>
                </div>
                <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Chapters Found</div>
              </div>
              <div className="bg-cream-50 dark:bg-dark-300/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Layers className="w-4 h-4 text-sage-500" />
                  <div className="text-2xl font-bold text-sage-500">{result.chunks_created}</div>
                </div>
                <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Chunks Created</div>
              </div>
              <div className="bg-cream-50 dark:bg-dark-300/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-sage-500" />
                  <div className="text-2xl font-bold text-sage-500">
                    {(result.processing_time_ms / 1000).toFixed(1)}s
                  </div>
                </div>
                <div className="text-xs text-charcoal-400 dark:text-charcoal-300">Processing Time</div>
              </div>
              <div className="bg-cream-50 dark:bg-dark-300/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <ScanLine className="w-4 h-4 text-sage-500" />
                  <span className={`text-sm font-medium ${result.is_scanned ? 'text-clay-500' : 'text-sage-500'}`}>
                    {result.is_scanned ? 'Scanned (OCR)' : 'Digital PDF'}
                  </span>
                </div>
                <div className="text-xs text-charcoal-400 dark:text-charcoal-300">PDF Type</div>
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <a href="/textbooks" className="btn-primary text-sm flex items-center gap-2">
                View Textbooks <ArrowRight className="w-4 h-4" />
              </a>
              <button onClick={resetForm} className="btn-secondary text-sm">
                Upload Another
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
