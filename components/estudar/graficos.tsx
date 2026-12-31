import React, { useState } from 'react';
import { cn } from '../../lib/utils';
import { formatarMinutos } from '../../utils/planoCargo';
import type { MinutosPorTipo, ResumoDosEstudos } from '../../utils/resumos';
import type { DiaDaSemana } from '../../utils/semana';
import { nomeDoDia } from '../plano/datas';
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

const Legenda: React.FC<{ lista: MinutosPorTipo[]; valores?: boolean }> = ({ lista, valores }) => (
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

const Lista: React.FC<{ titulo: string; periodo: string; vazio: string; itens: { materia: string; valor: React.ReactNode; barra: React.ReactNode }[]; children?: React.ReactNode }> = ({ titulo, periodo, vazio, itens, children }) => {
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

export const TempoPorMateria: React.FC<{ itens: ResumoDosEstudos['tempoPorMateria'] }> = ({ itens }) => {
  const maior = Math.max(1, ...itens.map(i => i.minutos));
  return (
    <Lista
      titulo="Tempo por matéria"
      periodo="Nesta semana"
      vazio="Você ainda não registrou estudo nesta semana."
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
