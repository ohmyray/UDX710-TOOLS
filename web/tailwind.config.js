/** @type {import('tailwindcss').Config} */
export default {
  // 使用class策略切换深色/浅色模式
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    // 扩展screens断点，支持小屏手机
    screens: {
      'xs': '320px',   // 小屏手机 (iPhone SE等)
      'sm': '375px',   // 标准手机 (iPhone 6/7/8)
      'md': '768px',   // 平板
      'lg': '1024px',  // 桌面
      'xl': '1280px',  // 大屏桌面
    },
    extend: {
      colors: {
        primary: '#06b6d4',
        secondary: '#f1f5f9',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#f43f5e',
        info: '#94a3b8',
        ink: {
          50: '#f5f8fc', 100: '#e8eef6', 200: '#cdd9e8', 300: '#a2b6cd',
          400: '#6f89a6', 500: '#4b6583', 600: '#364d69', 700: '#273a52',
          800: '#1a2a3e', 900: '#101d2e', 950: '#080f1b'
        },
        accent: {
          50: '#ecfeff', 100: '#cffafe', 200: '#a5f3fc', 300: '#67e8f9',
          400: '#22d3ee', 500: '#06b6d4', 600: '#0891b2', 700: '#0e7490',
          800: '#155e75', 900: '#164e63', 950: '#083344'
        },
        slate: {
          50: '#f5f8fc', 100: '#e8eef6', 200: '#cdd9e8', 300: '#a2b6cd',
          400: '#6f89a6', 500: '#4b6583', 600: '#364d69', 700: '#273a52',
          800: '#1a2a3e', 900: '#101d2e', 950: '#080f1b'
        },
        blue: {
          50: '#ecfeff', 100: '#cffafe', 200: '#a5f3fc', 300: '#67e8f9',
          400: '#22d3ee', 500: '#06b6d4', 600: '#0891b2', 700: '#0e7490',
          800: '#155e75', 900: '#164e63', 950: '#083344'
        },
        indigo: {
          50: '#eef4ff', 100: '#dbe8ff', 200: '#bdd4ff', 300: '#90b6ff',
          400: '#5c8df6', 500: '#3b6fe8', 600: '#2b57c9', 700: '#2445a1',
          800: '#223a7f', 900: '#203266', 950: '#151f3d'
        },
        purple: {
          50: '#f5f2ff', 100: '#eae3ff', 200: '#d5c8ff', 300: '#b49dff',
          400: '#8f70f5', 500: '#7051e6', 600: '#593bc6', 700: '#492f9e',
          800: '#3d2a7d', 900: '#332562', 950: '#1e173d'
        },
        violet: {
          50: '#f5f3ff', 100: '#ede9fe', 200: '#ddd6fe', 300: '#c4b5fd',
          400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed', 700: '#6d28d9',
          800: '#5b21b6', 900: '#4c1d95', 950: '#2e1065'
        },
        cyan: {
          50: '#ecfeff', 100: '#cffafe', 200: '#a5f3fc', 300: '#67e8f9',
          400: '#22d3ee', 500: '#06b6d4', 600: '#0891b2', 700: '#0e7490',
          800: '#155e75', 900: '#164e63', 950: '#083344'
        },
        teal: {
          50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 300: '#5eead4',
          400: '#2dd4bf', 500: '#14b8a6', 600: '#0d9488', 700: '#0f766e',
          800: '#115e59', 900: '#134e4a', 950: '#042f2e'
        },
        emerald: {
          50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7',
          400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857',
          800: '#065f46', 900: '#064e3b', 950: '#022c22'
        },
        green: {
          50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7',
          400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857',
          800: '#065f46', 900: '#064e3b', 950: '#022c22'
        },
        amber: {
          50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d',
          400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309',
          800: '#92400e', 900: '#78350f', 950: '#451a03'
        },
        yellow: {
          50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d',
          400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309',
          800: '#92400e', 900: '#78350f', 950: '#451a03'
        },
        orange: {
          50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 300: '#fdba74',
          400: '#fb923c', 500: '#f97316', 600: '#ea580c', 700: '#c2410c',
          800: '#9a3412', 900: '#7c2d12', 950: '#431407'
        },
        pink: {
          50: '#fdf4ff', 100: '#fae8ff', 200: '#f5d0fe', 300: '#d8b4fe',
          400: '#c084fc', 500: '#a855f7', 600: '#9333ea', 700: '#7e22ce',
          800: '#6b21a8', 900: '#581c87', 950: '#3b0764'
        },
        rose: {
          50: '#fdf4ff', 100: '#fae8ff', 200: '#f5d0fe', 300: '#d8b4fe',
          400: '#c084fc', 500: '#a855f7', 600: '#9333ea', 700: '#7e22ce',
          800: '#6b21a8', 900: '#581c87', 950: '#3b0764'
        },
        gray: {
          50: '#f5f8fc', 100: '#e8eef6', 200: '#cdd9e8', 300: '#a2b6cd',
          400: '#6f89a6', 500: '#4b6583', 600: '#364d69', 700: '#273a52',
          800: '#1a2a3e', 900: '#101d2e', 950: '#080f1b'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      },
      borderRadius: {
        'xl': '14px',
        '2xl': '20px',
        '3xl': '28px'
      },
      // 安全区域间距
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      // 最小触控尺寸
      minHeight: {
        'touch': '44px',
      },
      minWidth: {
        'touch': '44px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'spin-slow': 'spin 2s linear infinite'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        }
      }
    },
  },
  plugins: [],
}
