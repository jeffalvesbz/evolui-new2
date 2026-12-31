import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDownIcon, CheckIcon, PlayIcon } from './icons';
import { LoginPage } from './LoginPage';
import { Marca } from './Marca';
import { PricingSection } from './PricingSection';
import { PAGAMENTO_ATIVO } from '../src/config/pagamento';
import { Button } from './ui/Button';

const PASSOS = [
  { titulo: 'Cadastre o edital', texto: 'Cole as disciplinas e os assuntos. O Eleva mostra quanto já foi coberto e quanto falta.' },
  { titulo: 'Diga quanto tempo tem', texto: 'Informe os minutos de cada dia da semana. Zero minuto é folga, e a trilha respeita isso.' },
  { titulo: 'Siga a fila', texto: 'Abra o app e estude a primeira meta. O que atrasar volta para o começo da fila no dia seguinte.' },
];

const RECURSOS = [
  { titulo: 'Revisões agendadas', texto: 'Ao fechar um assunto, as revisões dele entram no calendário em intervalos crescentes.' },
  { titulo: 'Questões e simulados', texto: 'Anote quantas questões fez e acertou, registre seus simulados e veja a evolução por disciplina.' },
  { titulo: 'Flashcards', texto: 'Crie os seus, importe uma lista ou pegue um deck pronto.' },
  { titulo: 'Plano do seu mentor', texto: 'Entre com o código do mentor, receba o cronograma dele e ajuste do seu jeito.' },
  { titulo: 'Caderno de erros', texto: 'Guarde o que errou, com o motivo, e revise antes da prova.' },
  { titulo: 'Cronômetro e pomodoro', texto: 'O tempo estudado vai direto para o histórico, sem planilha.' },
];

const DUVIDAS = [
  { p: 'É grátis mesmo?', r: !PAGAMENTO_ATIVO ? 'Sim. O Eleva está em fase de testes, com tudo liberado e sem cartão.' : 'O plano grátis inclui um edital, flashcards manuais e o painel básico, sem cartão. Os planos pagos aumentam os limites de editais, ciclos e flashcards. A trilha e a fila de metas fazem parte do Premium.' },
  { p: 'Serve para qual concurso?', r: 'Para qualquer um. Você cadastra o edital que quiser, e também dá para usar em vestibular, residência ou certificação.' },
  { p: 'E se eu perder um dia?', r: 'As metas atrasadas entram primeiro no dia seguinte, e o que não couber passa para o próximo dia com espaço.' },
  { p: 'Como funcionam as revisões?', r: 'Por repetição espaçada: cada revisão marca a próxima um pouco mais longe, para você rever antes de esquecer.' },
  ...(PAGAMENTO_ATIVO ? [{ p: 'Posso cancelar quando quiser?', r: 'Pode. Não há fidelidade nem multa.' }] : []),
];

/** Prévia ilustrativa da tela Hoje. */
const Previa: React.FC = () => (
  <div aria-hidden className="select-none">
    <div className="rounded-3xl bg-card p-3 text-foreground sm:p-4">
      <p className="px-3 pb-3 pt-1 font-display text-lg font-semibold">Terça-feira, 12 de março</p>
      <div className="rounded-2xl bg-mata p-6 text-mata-foreground">
        <p className="text-sm text-mata-foreground/80"><span className="font-semibold text-mata-foreground">Próxima</span>&ensp;Direito Constitucional</p>
        <p className="mt-2 font-display text-2xl font-bold leading-snug">Controle de constitucionalidade</p>
        <p className="mt-3 text-sm text-mata-foreground/80">Teoria&ensp;1h&ensp;70% de acertos</p>
        <span className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-marca px-4 font-semibold text-marca-foreground"><PlayIcon className="h-4 w-4" weight="fill" />Iniciar</span>
      </div>
      <ul className="px-3">
        {[['Crase', 'Português, exercícios, 45min', false], ['Lei 8.112, arts. 1º a 30', 'Administrativo, lei seca, 30min', false], ['Porcentagem', 'Matemática, revisão, 20min', true]].map(([t, d, ok]) => (
          <li key={t as string} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${ok ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50'}`}>
              {ok && <CheckIcon className="h-3.5 w-3.5" weight="bold" />}
            </span>
            <span className="min-w-0"><span className={`block font-semibold ${ok ? 'text-muted-foreground line-through' : ''}`}>{t}</span><span className="block text-sm text-muted-foreground">{d}</span></span>
          </li>
        ))}
      </ul>
    </div>
  </div>
);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const cadastrar = () => navigate('/signup');

  if (pathname === '/login') return <LoginPage key="login" initialAuthMode="login" onVoltar={() => navigate('/')} />;
  if (pathname === '/signup' || pathname === '/cadastro') return <LoginPage key="signup" initialAuthMode="signup" onVoltar={() => navigate('/')} />;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="bg-mata text-mata-foreground">
        <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Marca />
          <nav className="flex items-center gap-2">
            {PAGAMENTO_ATIVO && <a href="#planos" className="hidden h-11 items-center px-4 text-mata-foreground/85 hover:text-mata-foreground sm:flex">Planos</a>}
            <Button variant="ghost" className="border border-mata-foreground/30 text-mata-foreground hover:bg-mata-foreground/10" onClick={() => navigate('/login')}>Entrar</Button>
          </nav>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-16">
          <div>
            <h1 className="text-[clamp(2.6rem,6.5vw,4.6rem)] font-bold leading-[1.08]">
              Saiba o que estudar agora
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-mata-foreground/85 sm:text-xl">
              O Eleva transforma o edital em uma fila de metas por dia. Atrasou? Ele replaneja sozinho, dentro do tempo que você tem.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button size="lg" variant="marca" onClick={cadastrar}>Criar conta grátis</Button>
              <span className="text-mata-foreground/75">Não pede cartão</span>
            </div>
          </div>
          <Previa />
        </div>
      </div>

      <main>
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="text-3xl font-bold sm:text-4xl">Do edital à meta de hoje</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {PASSOS.map((passo, i) => (
              <li key={passo.titulo} className="border-t-2 border-foreground pt-5">
                <p className="font-display text-xl font-semibold">{i + 1}. {passo.titulo}</p>
                <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_2fr]">
            <h2 className="text-3xl font-bold sm:text-4xl">O resto do estudo no mesmo lugar</h2>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {RECURSOS.map(({ titulo, texto }) => (
                <div key={titulo}>
                  <dt className="font-display text-xl font-semibold">{titulo}</dt>
                  <dd className="mt-1.5 leading-relaxed text-muted-foreground">{texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {PAGAMENTO_ATIVO && <PricingSection onSelect={cadastrar} />}

        <section className={`mx-auto grid max-w-6xl gap-10 px-5 pb-20 ${PAGAMENTO_ATIVO ? '' : 'pt-20'} sm:px-8 lg:grid-cols-[1fr_2fr]`}>
          <h2 className="text-3xl font-bold sm:text-4xl">Dúvidas comuns</h2>
          <div className="divide-y divide-border border-y border-border">
            {DUVIDAS.map(({ p, r }) => (
              <details key={p} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {p}
                  <ChevronDownIcon className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="pb-5 leading-relaxed text-muted-foreground">{r}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-mata text-mata-foreground">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-mata-foreground/20 pb-10">
            <p className="font-display text-2xl font-bold sm:text-3xl">Sua primeira meta pode ser hoje.</p>
            <Button size="lg" variant="marca" onClick={cadastrar}>Criar conta grátis</Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-8 text-mata-foreground/80">
            <Marca />
            <a href="mailto:suporte@meueleva.com" className="hover:text-mata-foreground">suporte@meueleva.com</a>
            <span>© {new Date().getFullYear()} Eleva</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
