/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#000000',
        ink: '#07070A',
        panel: '#0D0D12',
        raised: '#14141B',
        line: 'rgba(255,255,255,0.08)',
        fg: '#F4F4F7',
        muted: '#8B8B98',
        dim: '#55555F',
        apex: '#FF2E3B',
        volt: '#C6FF3D',
        cyan: '#2EE6FF',
      },
      fontFamily: {
        display: ['"Unbounded Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Tight Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        widest2: '0.32em',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'none' },
        },
        pulse2: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        pulse2: 'pulse2 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
