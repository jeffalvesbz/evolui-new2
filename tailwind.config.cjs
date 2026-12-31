// As cores vêm das variáveis de src/index.css. O color-mix faz funcionar as
// variações com transparência (bg-primary/10, border-border/60 etc.).
const cor = (nome) =>
  `color-mix(in srgb, var(--color-${nome}) calc(<alpha-value> * 100%), transparent)`;

const nomes = [
  'primary', 'primary-foreground', 'primary-dark', 'secondary', 'secondary-foreground',
  'background', 'foreground', 'card', 'card-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'border', 'input', 'success', 'destructive', 'mata', 'mata-foreground', 'marca', 'marca-foreground',
];

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './App.tsx',
    './{components,contexts,hooks,lib,routes,src,utils}/**/*.{ts,tsx}',
  ],
  theme: {
    // Sem sombras coloridas: classes como shadow-primary/30 não geram brilho
    boxShadowColor: {},
    extend: {
      colors: Object.fromEntries(nomes.map((nome) => [nome, cor(nome)])),
      fontFamily: {
        sans: ['"Hanken Grotesk Variable"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { md: '8px', lg: '10px', xl: '14px', '2xl': '20px', '3xl': '28px' },
      boxShadow: {
        sm: '0 1px 2px rgb(0 0 0 / 0.05)',
        DEFAULT: '0 1px 2px rgb(0 0 0 / 0.06)',
        md: '0 2px 6px rgb(0 0 0 / 0.07)',
        lg: '0 4px 14px rgb(0 0 0 / 0.08)',
        xl: '0 10px 28px rgb(0 0 0 / 0.12)',
        '2xl': '0 20px 48px rgb(0 0 0 / 0.2)',
      },
    },
  },
  plugins: [],
};
