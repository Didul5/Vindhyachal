import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FEFDFB',
          100: '#FBF8F1',
          200: '#F5EFE0',
          300: '#EDE4CC',
          400: '#E2D5B3',
          500: '#D4C49A',
        },
        sand: {
          50: '#FAF8F5',
          100: '#F3EDE4',
          200: '#E8DFD0',
          300: '#D9CCBA',
          400: '#C4B49A',
          500: '#A89878',
        },
        sage: {
          50: '#F4F7F4',
          100: '#E2EBE2',
          200: '#C5D7C5',
          300: '#A3BFA3',
          400: '#7DA37D',
          500: '#5C875C',
          600: '#476B47',
        },
        clay: {
          50: '#FDF5F0',
          100: '#FAE8DD',
          200: '#F3CDBA',
          300: '#E8AB8E',
          400: '#DA8A68',
          500: '#C86D4A',
        },
        charcoal: {
          50: '#F5F5F5',
          100: '#E6E6E6',
          200: '#CCCCCC',
          300: '#999999',
          400: '#666666',
          500: '#404040',
          600: '#2A2A2A',
          700: '#1A1A1A',
        },
        // dark mode surface colors
        dark: {
          50: '#1E1E2E',
          100: '#181825',
          200: '#11111B',
          300: '#292940',
          400: '#353550',
          500: '#45455A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['Sora', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out forwards',
        'fade-up': 'fadeUp 0.7s ease-out forwards',
        'slide-in': 'slideIn 0.5s ease-out forwards',
        'float': 'float 6s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
}

export default config
