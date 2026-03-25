'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/components/ThemeProvider'
import { Settings, WifiOff, Moon, Sun, Bell, LogOut } from 'lucide-react'
import toast from 'react-hot-toast'

export default function SettingsPage() {
  const { signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [lowBandwidth, setLowBandwidth] = useState(false)
  const [notifications, setNotifications] = useState(true)

  function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
    return (
      <button
        onClick={() => onChange(!enabled)}
        className={`w-11 h-6 rounded-full transition-colors relative
          ${enabled ? 'bg-sage-500' : 'bg-cream-300 dark:bg-dark-400'}`}
      >
        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all
          ${enabled ? 'left-[22px]' : 'left-0.5'}`}
        />
      </button>
    )
  }

  const settings = [
    {
      icon: theme === 'dark' ? Sun : Moon,
      title: 'Dark Mode',
      description: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      control: <Toggle enabled={theme === 'dark'} onChange={toggleTheme} />,
    },
    {
      icon: WifiOff,
      title: 'Low Bandwidth Mode',
      description: 'Shorter responses, less data usage. For slow connections.',
      control: <Toggle enabled={lowBandwidth} onChange={setLowBandwidth} />,
    },
    {
      icon: Bell,
      title: 'Study Reminders',
      description: 'Get reminded to study at your scheduled time.',
      control: <Toggle enabled={notifications} onChange={setNotifications} />,
    },
  ]

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-2xl font-bold text-charcoal-700 dark:text-cream-100">Settings</h1>
        <p className="text-charcoal-400 dark:text-charcoal-300 text-sm mt-1">Configure your experience</p>
      </motion.div>

      <div className="space-y-3">
        {settings.map((setting, i) => (
          <motion.div
            key={setting.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="card-solid p-5 flex items-center gap-4"
          >
            <div className="w-10 h-10 rounded-xl bg-cream-100 dark:bg-dark-300 flex items-center justify-center
                          text-charcoal-500 dark:text-charcoal-300">
              <setting.icon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-charcoal-700 dark:text-cream-100 text-sm">{setting.title}</h3>
              <p className="text-xs text-charcoal-400 dark:text-charcoal-400">{setting.description}</p>
            </div>
            {setting.control}
          </motion.div>
        ))}
      </div>

      {/* danger zone */}
      <div className="pt-6 border-t border-cream-200 dark:border-dark-400">
        <h3 className="text-sm font-medium text-charcoal-500 dark:text-charcoal-400 mb-3">Account</h3>
        <button
          onClick={() => {
            signOut()
            toast.success('Signed out')
          }}
          className="flex items-center gap-2 px-4 py-3 text-sm text-clay-500 dark:text-clay-400
                   hover:bg-clay-50 dark:hover:bg-clay-500/10 rounded-xl transition-colors w-full"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  )
}
