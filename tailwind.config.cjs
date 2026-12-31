// As cores vêm das variáveis de src/index.css. O color-mix faz funcionar as
// variações com transparência (bg-primary/10, border-border/60 etc.).
const cor = (nome) =>
  `color-mix(in srgb, var(--color-${nome}) calc(<alpha-value> * 100%), transparent)`;

const nomes = [
  'primary', 'primary-foreground', 'primary-dark', 'secondary', 'secondary-foreground',
  'background', 'foreground', 'card', 'card-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'border', 'input', 'success', 'destructive', 'mata', 'mata-foreground', 'marca', 'marca-foreground',
  'popover', 'popover-foreground', 'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent', 'sidebar-border', 'sidebar-badge',
  'painel', 'painel-suave', 'painel-trilho', 'planejado',
  'teoria', 'teoria-fundo', 'questoes', 'questoes-fundo', 'revisao', 'revisao-fundo',
  'grafico-teoria', 'grafico-questoes', 'grafico-revisao', 'grafico-outro',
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
        sans: ['"Archivo Variable"', 'system-ui', 'sans-serif'],
        display: ['"Archivo Variable"', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { md: '4px', lg: '6px', xl: '8px', '2xl': '8px', '3xl': '10px' },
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
  plugins: [require('tailwindcss-animate')],
};
