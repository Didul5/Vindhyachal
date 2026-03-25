'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { User, Save, Loader2, Globe, Target, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState({
    preferred_language: 'en',
    difficulty_level: 'medium',
    study_goal_minutes: 30,
    subjects_of_interest: [] as string[],
  })
  const [newSubject, setNewSubject] = useState('')

  useEffect(() => {
    api.getProfile()
      .then((p) => setProfile({
        preferred_language: p.preferred_language || 'en',
        difficulty_level: p.difficulty_level || 'medium',
        study_goal_minutes: p.study_goal_minutes || 30,
        subjects_of_interest: p.subjects_of_interest || [],
      }))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function handleSave() {
    setSaving(true)
    try {
      await api.updateProfile(profile)
      toast.success('Profile updated!')
    } catch (err: any) {
      toast.error(err.message || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  function addSubject() {
    if (newSubject.trim() && !profile.subjects_of_interest.includes(newSubject.trim())) {
      setProfile((p) => ({
        ...p,
        subjects_of_interest: [...p.subjects_of_interest, newSubject.trim()],
      }))
      setNewSubject('')
    }
  }

  function removeSubject(s: string) {
    setProfile((p) => ({
      ...p,
      subjects_of_interest: p.subjects_of_interest.filter((x) => x !== s),
    }))
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-3 border-sage-200 border-t-sage-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">Student Profile</h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">Personalize your learning experience</p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card-solid p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-sage-100 dark:bg-sage-600/20 flex items-center justify-center">
            <User className="w-7 h-7 text-sage-500 dark:text-sage-400" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-charcoal-700 dark:text-cream-100">
              {user?.user_metadata?.full_name || 'Student'}
            </h2>
            <p className="text-sm text-charcoal-400 dark:text-charcoal-300">{user?.email}</p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
                <Globe className="w-4 h-4" /> Preferred Language
              </label>
              <select
                value={profile.preferred_language}
                onChange={(e) => setProfile((p) => ({ ...p, preferred_language: e.target.value }))}
                className="input-field"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="ta">Tamil</option>
                <option value="te">Telugu</option>
                <option value="bn">Bengali</option>
                <option value="mr">Marathi</option>
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
                <Target className="w-4 h-4" /> Difficulty Level
              </label>
              <select
                value={profile.difficulty_level}
                onChange={(e) => setProfile((p) => ({ ...p, difficulty_level: e.target.value }))}
                className="input-field"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5">
              <Clock className="w-4 h-4" /> Daily Study Goal (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={300}
              value={profile.study_goal_minutes}
              onChange={(e) => setProfile((p) => ({ ...p, study_goal_minutes: parseInt(e.target.value) || 30 }))}
              className="input-field w-32"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-charcoal-600 dark:text-charcoal-300 mb-1.5 block">
              Subjects of Interest
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {profile.subjects_of_interest.map((s) => (
                <span key={s} className="px-3 py-1 bg-sage-50 dark:bg-sage-600/20 text-sage-600 dark:text-sage-400
                                       rounded-full text-sm flex items-center gap-1.5">
                  {s}
                  <button onClick={() => removeSubject(s)}
                    className="text-sage-400 dark:text-sage-500 hover:text-sage-600 dark:hover:text-sage-300 ml-0.5">
                    &times;
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSubject())}
                className="input-field flex-1"
                placeholder="Add a subject..."
              />
              <button onClick={addSubject} className="btn-secondary text-sm py-2">Add</button>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.button
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        onClick={handleSave}
        disabled={saving}
        className="btn-primary flex items-center gap-2 disabled:opacity-60"
      >
        {saving ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
        ) : (
          <><Save className="w-4 h-4" /> Save Profile</>
        )}
      </motion.button>
    </div>
  )
}
