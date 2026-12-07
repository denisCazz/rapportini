/** @type {import('tailwindcss').Config} */

/**
 * Colore del tema da variabile CSS con supporto ai modificatori di opacità
 * (es. bg-primary/10): senza, Tailwind 3 li ignora e il colore resta trasparente.
 */
const withAlpha = (name) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        heading: ['var(--font-heading)', 'var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: withAlpha('border'),
        input: withAlpha('input'),
        ring: withAlpha('ring'),
        background: withAlpha('background'),
        foreground: withAlpha('foreground'),
        card: {
          DEFAULT: withAlpha('card'),
          foreground: withAlpha('card-foreground'),
        },
        popover: {
          DEFAULT: withAlpha('popover'),
          foreground: withAlpha('popover-foreground'),
        },
        muted: {
          DEFAULT: withAlpha('muted'),
          foreground: withAlpha('muted-foreground'),
        },
        accent: {
          DEFAULT: withAlpha('accent'),
          foreground: withAlpha('accent-foreground'),
        },
        destructive: {
          DEFAULT: withAlpha('destructive'),
          foreground: withAlpha('destructive-foreground'),
        },
        primary: {
          DEFAULT: withAlpha('primary'),
          foreground: withAlpha('primary-foreground'),
          50: '#fef2f2',
          100: '#fde3e4',
          200: '#fbcbcd',
          300: '#f6a3a6',
          400: '#ee6b70',
          500: '#e03c42',
          600: '#d2232a',
          700: '#b01b21',
          800: '#911a1f',
          900: '#781b1f',
          950: '#41090c',
        },
        secondary: {
          DEFAULT: withAlpha('secondary'),
          foreground: withAlpha('secondary-foreground'),
        },
        surface: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        }
      },
      // Anello predefinito (ring/ring-1 senza colore): colore del tema, non il blu di Tailwind
      ringColor: { DEFAULT: withAlpha('ring') },
      ringOpacity: { DEFAULT: '0.4' },
      boxShadow: {
        soft: '0 1px 3px 0 rgba(0, 0, 0, 0.06), 0 1px 2px -1px rgba(0, 0, 0, 0.06)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
