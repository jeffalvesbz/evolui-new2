import React, { useState } from 'react';
import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '../../lib/utils';
import { addDaysISO } from '../../utils/dateUtils';
import { getSegundaISO } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import type { MinutosPorTipo, ResumoDosEstudos } from '../../utils/resumos';
import type { DiaDaSemana } from '../../utils/semana';
import { nomeDoDia, porExtenso } from '../plano/datas';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../shadcn/card';

const TIPOS = [
  { tipo: 'teoria', nome: 'Teoria', cor: 'bg-grafico-teoria' },
  { tipo: 'questoes', nome: 'Questões', cor: 'bg-grafico-questoes' },
  { tipo: 'revisao', nome: 'Revisão', cor: 'bg-grafico-revisao' },
  { tipo: 'outro', nome: 'Fora do plano', cor: 'bg-grafico-outro' },
] as const;

const tempo = (minutos: number) => (Math.round(minutos) ? formatarMinutos(Math.round(minutos)) : '0h');
const usados = (tipos: MinutosPorTipo) => TIPOS.filter(({ tipo }) => tipos[tipo] > 0);
const porExtensoTipos = (tipos: MinutosPorTipo) => usados(tipos).map(({ tipo, nome }) => `${nome} ${tempo(tipos[tipo])}`).join(', ');

export const Legenda: React.FC<{ lista: MinutosPorTipo[]; valores?: boolean }> = ({ lista, valores }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
    {TIPOS.map(({ tipo, nome, cor }) => ({ tipo, nome, cor, total: lista.reduce((soma, t) => soma + t[tipo], 0) }))
      .filter(({ tipo, total }) => tipo !== 'outro' || total > 0)
      .map(({ tipo, nome, cor, total }) => (
        <li key={tipo} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('h-3 w-3 rounded-[3px]', cor)} />
          <span className="text-muted-foreground">{nome}</span>
          {valores && <b>{tempo(total)}</b>}
        </li>
      ))}
  </ul>
);

const DIA_CURTO = { seg: 'seg', ter: 'ter', qua: 'qua', qui: 'qui', sex: 'sex', sab: 'sáb', dom: 'dom' };

/** Uma coluna por dia: o contorno é o plano, a cor é o que foi estudado. Tocar num dia mostra os números dele. */
export const SuaSemana: React.FC<{ semana: DiaDaSemana[]; tempo: MinutosPorTipo[]; hoje: string }> = ({ semana, tempo: porDia, hoje }) => {
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const somar = (campo: 'estudado' | 'planejado') => semana.reduce((total, d) => total + d[campo], 0);
  const maior = Math.max(60, ...semana.map(d => Math.max(d.estudado, d.planejado)));
  const dia = escolhido === null ? null : semana[escolhido];
  return (
    <Card className="flex flex-1 flex-col border-transparent bg-muted">
      <CardHeader>
        <CardTitle>Sua semana</CardTitle>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <b className="text-[34px] font-extrabold leading-none tracking-[-0.02em]">{tempo(somar('estudado'))}</b>
          <span className="text-muted-foreground">de {tempo(somar('planejado'))} no plano</span>
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <ul className="flex min-h-[190px] flex-1 gap-1.5 sm:gap-2.5">
          {semana.map(({ iso, dia: nome, estudado, planejado }, i) => (
            <li key={iso} className="flex min-w-0 flex-1">
              <button
                type="button"
                aria-pressed={escolhido === i}
                aria-label={`${nomeDoDia(iso)}: ${tempo(estudado)} de ${tempo(planejado)}`}
                onClick={() => setEscolhido(escolhido === i ? null : i)}
                className={cn('flex w-full flex-col items-center rounded-xl px-0.5 pb-1.5 pt-1 transition-colors hover:bg-foreground/5', escolhido === i && 'bg-foreground/10 hover:bg-foreground/10')}
              >
                <span className="h-6 whitespace-nowrap text-sm font-semibold">{estudado ? formatarMinutos(estudado).replace(' min', 'm') : ''}</span>
                <span className="relative w-full max-w-9 flex-1">
                  {planejado > 0 && (
                    <span className="absolute inset-x-0 bottom-0 rounded-[6px] border-2 border-dashed border-foreground/25" style={{ height: `${(planejado / maior) * 100}%` }} />
                  )}
                  <span className="absolute inset-x-0 bottom-0 flex flex-col-reverse gap-0.5 overflow-hidden rounded-t-[6px]" style={{ height: `${(estudado / maior) * 100}%` }}>
                    {usados(porDia[i]).map(({ tipo, cor }) => <span key={tipo} className={cn('min-h-[3px] w-full', cor)} style={{ flexGrow: porDia[i][tipo] }} />)}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/25" />
                </span>
                <span className={cn('mt-1.5 rounded-full px-2 text-[15px]', iso === hoje ? 'bg-foreground font-bold text-background' : 'text-muted-foreground')}>{DIA_CURTO[nome]}</span>
              </button>
            </li>
          ))}
        </ul>
        <div aria-live="polite" className="mt-3 min-h-[52px]">
          <p className="mb-1 text-[15px]">
            {dia ? <><b>{nomeDoDia(dia.iso)}</b>, {tempo(dia.estudado)} de {tempo(dia.planejado)}</> : <span className="text-muted-foreground">O contorno é o plano. Toque num dia para ver.</span>}
          </p>
          <Legenda lista={escolhido === null ? porDia : [porDia[escolhido]]} valores />
        </div>
      </CardContent>
    </Card>
  );
};

export const Lista: React.FC<{ titulo: string; periodo: string; vazio: string; itens: { materia: string; valor: React.ReactNode; barra: React.ReactNode }[]; children?: React.ReactNode }> = ({ titulo, periodo, vazio, itens, children }) => {
  const [tudo, setTudo] = useState(false);
  return (
    <Card className="border-transparent bg-muted">
      <CardHeader><CardTitle>{titulo}</CardTitle><CardDescription>{periodo}</CardDescription></CardHeader>
      <CardContent>
        {itens.length === 0 ? <p className="text-muted-foreground">{vazio}</p> : (
          <>
            {children}
            <ul className="space-y-3.5">
              {(tudo ? itens : itens.slice(0, 5)).map(({ materia, valor, barra }) => (
                <li key={materia}>
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words font-semibold leading-snug">{materia}</span>
                    <span className="shrink-0">{valor}</span>
                  </p>
                  {barra}
                </li>
              ))}
            </ul>
            {itens.length > 5 && (
              <button type="button" className="link mt-2 min-h-11" onClick={() => setTudo(!tudo)}>{tudo ? 'Ver menos' : `Ver todas as ${itens.length}`}</button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

/** Verde é o que acertou, salmão o que errou. A matéria mais fraca vem primeiro. */
export const AcertosPorMateria: React.FC<{ itens: ResumoDosEstudos['acertosPorMateria'] }> = ({ itens }) => (
  <Lista
    titulo="Acertos por matéria"
    periodo="Últimos 30 dias, a mais fraca primeiro"
    vazio="Lance suas questões para ver os acertos aqui."
    itens={itens.map(({ materia, questoes, porcentagem }) => ({
      materia,
      valor: <><b>{porcentagem}%</b> <span className="text-[15px] text-muted-foreground">de {questoes}</span></>,
      barra: (
        <span aria-hidden="true" className="mt-1.5 flex h-3 gap-0.5 overflow-hidden rounded-[4px]">
          {porcentagem > 0 && <span className="bg-grafico-questoes" style={{ width: `${porcentagem}%` }} />}
          {porcentagem < 100 && <span className="flex-1 bg-grafico-revisao" />}
        </span>
      ),
    }))}
  >
    <ul className="mb-4 flex gap-4 text-[15px] text-muted-foreground">
      <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-[3px] bg-grafico-questoes" />Acertos</li>
      <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-[3px] bg-grafico-revisao" />Erros</li>
    </ul>
  </Lista>
);

export const TempoPorMateria: React.FC<{ itens: ResumoDosEstudos['tempoPorMateria']; periodo?: string; vazio?: string }> = ({
  itens, periodo = 'Nesta semana', vazio = 'Você ainda não registrou estudo nesta semana.',
}) => {
  const maior = Math.max(1, ...itens.map(i => i.minutos));
  return (
    <Lista
      titulo="Tempo por matéria"
      periodo={periodo}
      vazio={vazio}
      itens={itens.map(({ materia, minutos, tipos }) => ({
        materia,
        valor: <b>{tempo(minutos)}</b>,
        barra: (
          <span role="img" aria-label={porExtensoTipos(tipos)} title={porExtensoTipos(tipos)} className="mt-1.5 flex h-3 gap-0.5 overflow-hidden rounded-r-[4px]" style={{ width: `${(minutos / maior) * 100}%` }}>
            {usados(tipos).map(({ tipo, cor }) => <span key={tipo} className={cn('min-w-[3px]', cor)} style={{ flexGrow: tipos[tipo] }} />)}
          </span>
        ),
      }))}
    >
      <div className="mb-4"><Legenda lista={itens.map(i => i.tipos)} /></div>
    </Lista>
  );
};

/** Uma cor só, para comparar tamanhos. O número vai escrito ao lado. */
export const Barra: React.FC<{ valor: number; cor?: string; className?: string }> = ({ valor, cor = 'bg-grafico-teoria', className }) => (
  <span aria-hidden="true" className={cn('block h-2.5 overflow-hidden rounded-[4px] bg-foreground/10', className)}>
    <span className={cn('block h-full rounded-r-[4px]', cor)} style={{ width: `${Math.min(100, Math.max(0, valor))}%` }} />
  </span>
);

export interface Coluna {
  chave: string;
  /** Embaixo da coluna. Vazio pula, para os nomes não se encostarem. */
  rotulo: string;
  nome: string;
  tipos: MinutosPorTipo;
}

const totalDe = (tipos: MinutosPorTipo) => TIPOS.reduce((soma, { tipo }) => soma + tipos[tipo], 0);

/** Tempo em sequência, dividido por tipo de estudo. Tocar numa coluna mostra os números dela. */
export const ColunasDeTempo: React.FC<{ itens: Coluna[] }> = ({ itens }) => {
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const coluna = itens.find(i => i.chave === escolhida);
  const maior = Math.max(60, ...itens.map(i => totalDe(i.tipos)));
  const cabeNumero = itens.length <= 12;
  return (
    <>
      <ul className={cn('flex h-[230px]', cabeNumero ? 'gap-1 sm:gap-2' : 'gap-px sm:gap-1')}>
        {itens.map(({ chave, rotulo, nome, tipos }) => {
          const total = totalDe(tipos);
          return (
            <li key={chave} className="flex min-w-0 flex-1">
              <button
                type="button"
                aria-pressed={escolhida === chave}
                aria-label={`${nome}: ${tempo(total)}`}
                title={`${nome}: ${tempo(total)}`}
                onClick={() => setEscolhida(escolhida === chave ? null : chave)}
                className={cn('flex w-full min-w-0 flex-col items-center rounded-md pt-1 transition-colors hover:bg-foreground/5', escolhida === chave && 'bg-foreground/10 hover:bg-foreground/10')}
              >
                {cabeNumero && <span className="h-6 whitespace-nowrap text-[13px] font-semibold sm:text-sm">{total >= 30 ? `${Math.round(total / 60)}h` : ''}</span>}
                <span className="relative w-full max-w-10 flex-1">
                  <span className="absolute inset-x-0 bottom-0 flex flex-col-reverse gap-0.5 overflow-hidden rounded-t-[4px]" style={{ height: `${(total / maior) * 100}%` }}>
                    {usados(tipos).map(({ tipo, cor }) => <span key={tipo} className={cn('min-h-[2px] w-full', cor)} style={{ flexGrow: tipos[tipo] }} />)}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/25" />
                </span>
                <span className="mt-1.5 h-5 whitespace-nowrap text-[13px] text-muted-foreground sm:text-sm">{rotulo}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite" className="mt-3 min-h-[52px]">
        <p className="mb-1 text-[15px]">
          {coluna ? <><b>{coluna.nome}</b>, {tempo(totalDe(coluna.tipos))}</> : <span className="text-muted-foreground">Toque numa coluna para ver.</span>}
        </p>
        <Legenda lista={coluna ? [coluna.tipos] : itens.map(i => i.tipos)} valores />
      </div>
    </>
  );
};

export interface PontoDeAcerto {
  chave: string;
  rotulo: string;
  nome: string;
  /** null não ganha ponto, em vez de cair para 0%. */
  valor: number | null;
  detalhe: string;
}

const DicaDoPonto: React.FC<{ active?: boolean; payload?: { payload: PontoDeAcerto }[] }> = ({ active, payload }) => {
  const ponto = payload?.[0]?.payload;
  if (!active || !ponto || ponto.valor === null) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-[15px] shadow-md">
      <p className="text-muted-foreground">{ponto.nome}</p>
      <p className="font-semibold">{ponto.valor}% de acertos</p>
      <p>{ponto.detalhe}</p>
    </div>
  );
};

/** Porcentagem de acertos no tempo. */
export const LinhaDeAcertos: React.FC<{ pontos: PontoDeAcerto[] }> = ({ pontos }) => {
  const comValor = pontos.filter(p => p.valor !== null);
  // Com poucos pontos cabem todos os números; com muitos, só o último
  const rotulados = new Set((comValor.length <= 6 ? comValor : comValor.slice(-1)).map(p => p.chave));
  const eixo = { stroke: 'var(--color-muted-foreground)', fontSize: 14, tickLine: false, axisLine: false } as const;
  return (
    // relative: a lista só para leitor de tela não pode aumentar a página
    <div className="relative">
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={pontos} margin={{ top: 26, right: 26, left: -14, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="chave" tickFormatter={chave => pontos.find(p => p.chave === chave)?.rotulo ?? ''} interval="preserveStartEnd" minTickGap={6} padding={{ left: 14, right: 6 }} {...eixo} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" {...eixo} />
            <Tooltip content={<DicaDoPonto />} cursor={{ stroke: 'var(--color-muted-foreground)' }} />
            <Line
              type="linear"
              dataKey="valor"
              stroke="var(--color-grafico-questoes)"
              strokeWidth={2.5}
              dot={{ r: 5, fill: 'var(--color-grafico-questoes)', stroke: 'var(--color-muted)', strokeWidth: 2 }}
              activeDot={{ r: 7 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="chave"
                content={({ x, y, value }) => (rotulados.has(String(value))
                  ? <text x={Number(x)} y={Number(y) - 13} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--color-foreground)">{pontos.find(p => p.chave === value)?.valor}%</text>
                  : null)}
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only">
        {comValor.map(p => <li key={p.chave}>{p.nome}: {p.valor}%, {p.detalhe}</li>)}
      </ul>
    </div>
  );
};

const FAIXAS = [
  { ate: 0, cor: 'bg-foreground/10' },
  { ate: 60, cor: 'bg-grafico-teoria/30' },
  { ate: 120, cor: 'bg-grafico-teoria/60' },
  { ate: Infinity, cor: 'bg-grafico-teoria' },
];
const SEMANAS_NO_MAPA = 26;

/** Um quadrado por dia, uma coluna por semana. Quanto mais forte, mais tempo de estudo. */
export const MapaDeDias: React.FC<{ minutosPorDia: Map<string, number>; hoje: string }> = ({ minutosPorDia, hoje }) => {
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const inicio = addDaysISO(getSegundaISO(hoje), -7 * (SEMANAS_NO_MAPA - 1));
  const dias = Array.from({ length: SEMANAS_NO_MAPA * 7 }, (_, i) => addDaysISO(inicio, i)).filter(dia => dia <= hoje);
  const estudados = dias.filter(dia => (minutosPorDia.get(dia) ?? 0) > 0).length;
  const texto = (dia: string) => `${nomeDoDia(dia)}, ${porExtenso(dia)}: ${tempo(minutosPorDia.get(dia) ?? 0)}`;
  return (
    <>
      <div role="img" aria-label={`${estudados} dias de estudo nos últimos seis meses`} className="grid grid-flow-col grid-rows-7 gap-[3px] sm:gap-1" style={{ gridTemplateColumns: `repeat(${SEMANAS_NO_MAPA}, minmax(0, 1fr))` }}>
        {dias.map(dia => (
          <span
            key={dia}
            title={texto(dia)}
            onClick={() => setEscolhido(dia)}
            className={cn('aspect-square rounded-[3px]', FAIXAS.find(f => (minutosPorDia.get(dia) ?? 0) <= f.ate)!.cor, escolhido === dia && 'outline outline-2 outline-foreground')}
          />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[15px] text-muted-foreground">
        <p className="flex items-center gap-1.5">nada {FAIXAS.map(f => <span key={f.cor} aria-hidden="true" className={cn('h-3.5 w-3.5 rounded-[3px]', f.cor)} />)} mais de 2h</p>
        <p aria-live="polite">{escolhido ? texto(escolhido) : 'Toque num dia para ver.'}</p>
      </div>
    </>
  );
};
