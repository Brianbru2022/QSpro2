/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './App.tsx',
    './index.tsx',
    './components/**/*.{js,ts,jsx,tsx}',
    './contexts/**/*.{js,ts,jsx,tsx}',
    './hooks/**/*.{js,ts,jsx,tsx}',
    './utils/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#f3f6f8',
          100: '#e3eaef',
          200: '#c9d6df',
          300: '#a8bcc9',
          400: '#7e98a9',
          500: '#5f7c8f',
          600: '#476476',
          700: '#385060',
          800: '#2d414d',
          900: '#263640',
          950: '#18242c',
        },
        surface: {
          DEFAULT: '#ffffff',
          elevated: '#fbfbfa',
          muted: '#f3f4f5',
          50: '#f7f8f8',
          100: '#eef1f3',
          200: '#d9e0e5',
          800: '#1b242c',
          900: '#131b22',
          950: '#0d1318',
        },
      },
      borderRadius: {
        app: '14px',
        'app-sm': '10px',
        'app-lg': '20px',
        'app-xl': '28px',
      },
      boxShadow: {
        app: '0 1px 2px rgb(15 23 42 / 0.04), 0 8px 22px -18px rgb(15 23 42 / 0.12)',
        'app-md': '0 12px 30px -22px rgb(15 23 42 / 0.16), 0 4px 10px rgb(15 23 42 / 0.05)',
        'app-lg': '0 20px 42px -26px rgb(15 23 42 / 0.2), 0 10px 22px -18px rgb(15 23 42 / 0.1)',
        card: '0 1px 2px rgb(15 23 42 / 0.03), 0 12px 26px -24px rgb(15 23 42 / 0.1)',
        'card-hover': '0 18px 34px -26px rgb(15 23 42 / 0.16), 0 8px 18px -16px rgb(15 23 42 / 0.08)',
      },
      spacing: {
        app: '1rem',
        'app-lg': '1.5rem',
        18: '4.5rem',
      },
    },
  },
  plugins: [],
};
