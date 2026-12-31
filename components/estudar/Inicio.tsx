import React, { useMemo } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { addDaysISO } from '../../utils/dateUtils';
import { diasEntre, getSegundaISO } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { preverTermino } from '../../utils/previsao';
import { resumirEstudos } from '../../utils/resumos';
import { resumirSemana } from '../../utils/semana';
import { AvisosMentor } from '../Mentoria';
import { porExtenso } from '../plano/datas';
import { Card, CardContent, CardHeader, CardTitle } from '../shadcn/card';
import { Progress } from '../shadcn/progress';
import { Button } from '../ui/Button';
import AvisoDoDia from './AvisoDoDia';
import AvisoDoPlano from './AvisoDoPlano';
import { AcertosPorMateria, SuaSemana, TempoPorMateria } from './graficos';
import { iniciarMeta } from './iniciarMeta';
import { Etiqueta, type Numero } from './pecas';
import { useDia, type Dia } from './useDia';

type Navegar = (view: string) => void;

const horas = (minutos: number) => (minutos < 600 ? formatarMinutos(minutos) : `${Math.round(minutos / 60)}h`);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Término previsto comparado com a prova. */
const usePrevisao = (): { numero: Numero | null; tarde: boolean } => {
  const { disciplinas } = useDisciplinasStore();
  const sessoes = useEstudosStore(state => state.sessoes);
  const prova = useEditalStore(state => (state.editalAtivo?.data_alvo ?? '').split('T')[0]);
  const { metas, minutosPorDia, pausas, hoje } = useMetasStore();
  return useMemo(() => {
    const previsao = preverTermino({ disciplinas, sessoes, metas, minutosPorDia, prova: prova || null, hoje, pausas });
    if (!previsao || previsao.faltam === 0) return { numero: null, tarde: false };
    const { termino, atrasado } = previsao;
    if (!termino) return { numero: { valor: '+5 anos', texto: 'para terminar neste ritmo' }, tarde: atrasado };
    const outroAno = termino.slice(0, 4) !== hoje.slice(0, 4) && diasEntre(hoje, termino) > 300;
    const folga = prova > hoje ? diasEntre(termino, prova) : null;
    const texto = folga === null ? 'término previsto'
      : folga === 0 ? 'término previsto, no dia da prova'
      : `término previsto, ${plural(Math.abs(folga), 'dia', 'dias')} ${folga > 0 ? 'antes' : 'depois'} da prova`;
    return { numero: { valor: porExtenso(termino, outroAno ? 'MMM yyyy' : 'd MMM').replace('.', ''), texto }, tarde: atrasado };
  }, [disciplinas, sessoes, metas, minutosPorDia, prova, hoje, pausas]);
};

const Painel: React.FC<{ dia: Dia; numeros: Numero[]; tarde: boolean; navegar: Navegar }> = ({ dia, numeros, tarde, navegar }) => {
  const { faltam, resumo, capacidade, dataDeHoje } = dia;
  const titulo = faltam.length
    ? `${faltam.length === 1 ? 'Falta' : 'Faltam'} ${faltam.length} de ${resumo.total} hoje`
    : resumo.total ? 'Tudo feito por hoje' : capacidade ? 'Nada para hoje' : 'Hoje é folga';
  return (
    <section aria-label="Seu dia" className="rounded-[12px] bg-painel px-5 py-7 text-white sm:px-10 sm:py-9">
      <h1 className="titulo-tela">{titulo}</h1>
      <p className="mt-3 text-lg text-painel-suave">{dataDeHoje}.{faltam[0] && ` Próxima: ${faltam[0].titulo}.`}</p>
      {resumo.minutosTotal > 0 && (
        <div className="mt-6 flex items-center gap-4">
          <Progress value={(resumo.minutosFeitos / resumo.minutosTotal) * 100} aria-label="Tempo de hoje já feito" className="h-3 flex-1 bg-painel-trilho" indicatorClassName="bg-white" />
          <b className="shrink-0">{resumo.minutosFeitos ? formatarMinutos(resumo.minutosFeitos) : '0h'} de {formatarMinutos(resumo.minutosTotal)}</b>
        </div>
      )}
      {numeros.length > 0 && (
        <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-painel-trilho pt-6 lg:grid-cols-4">
          {numeros.map(({ valor, texto }) => (
            <div key={texto} className="flex flex-col-reverse justify-end">
              <dt className="mt-1 text-base leading-snug text-painel-suave">{texto}</dt>
              <dd className="text-[28px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[34px]">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {tarde && (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-white px-5 py-3 text-[#14161F]">
          <p className="min-w-0 flex-1 basis-60">Neste ritmo, o plano não termina antes da prova.</p>
          <button type="button" className="min-h-11 font-semibold text-[#1F2F9E] hover:underline" onClick={() => navegar('ajustar')}>Ver como dar tempo</button>
        </div>
      )}
    </section>
  );
};

const AtividadesDoDia: React.FC<{ dia: Dia; navegar: Navegar }> = ({ dia: { lista, faltam, nadaPlanejado }, navegar }) => {
  const proxima = faltam[0];
  const emAndamento = useEstudosStore(state => !!proxima && state.sessaoAtual?.metaId === proxima.id);
  return (
    <Card className="border-transparent bg-muted">
      <CardHeader><CardTitle>Atividades de hoje</CardTitle></CardHeader>
      <CardContent>
        {lista.length > 0 ? (
          <ul>
            {lista.map(meta => {
              const feita = meta.status === 'concluida';
              return (
                <li key={meta.id} className="flex items-center gap-3.5 border-b border-foreground/10 py-2">
                  <span aria-hidden="true" className={`h-[22px] w-[22px] shrink-0 rounded-full border-2 ${feita ? 'border-primary bg-primary' : 'border-destructive'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold leading-snug">{meta.titulo}{feita && <span className="sr-only">, feita</span>}</span>
                    <span className="block text-base text-muted-foreground">{meta.disciplina_nome}</span>
                  </span>
                  <Etiqueta modalidade={meta.modalidade} className="hidden sm:inline-flex" />
                  <span className="w-[62px] shrink-0 text-right font-semibold">{formatarMinutos(meta.minutos)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            {nadaPlanejado ? 'Não há mais nada no plano. Crie um ciclo com suas matérias ou monte a semana.' : 'Nada marcado para hoje. Se quiser estudar, adiante o próximo dia.'}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          {proxima ? (
            <>
              <Button onClick={() => iniciarMeta(proxima)}>{emAndamento || lista.length > faltam.length ? 'Continuar estudando' : 'Começar a estudar'}</Button>
              <button type="button" className="link min-h-11" onClick={() => navegar('atividades')}>Ver detalhes</button>
            </>
          ) : nadaPlanejado ? (
            <>
              <Button onClick={() => navegar('ciclos')}>Criar um ciclo</Button>
              <button type="button" className="link min-h-11" onClick={() => navegar('planejamento')}>Montar a semana</button>
            </>
          ) : (
            <Button variant="outline" onClick={() => navegar('atividades')}>Abrir atividades</Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

const Inicio: React.FC<{ setActiveView: Navegar }> = ({ setActiveView }) => {
  const dia = useDia();
  const { estado, hoje } = dia;
  const { metas, proximas } = useMetasStore();
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const segunda = getSegundaISO(hoje);
  const estudos = useMemo(() => resumirEstudos(disciplinas, sessoes, metas, hoje, segunda), [disciplinas, sessoes, metas, hoje, segunda]);
  const semana = useMemo(() => resumirSemana(metas, proximas, sessoes, segunda), [metas, proximas, sessoes, segunda]);
  const { numero: termino, tarde } = usePrevisao();
  const numeros: Numero[] = [
    ...(estudos.edital !== null ? [{ valor: `${estudos.edital}%`, texto: 'do edital estudado' }] : []),
    ...(estudos.dias ? [{ valor: horas(estudos.minutos), texto: `estudadas em ${plural(estudos.dias, 'dia', 'dias')}` }] : []),
    ...(estudos.acertos30 !== null ? [{ valor: `${estudos.acertos30}%`, texto: 'de acertos em 30 dias' }] : []),
    ...(termino ? [termino] : []),
  ];
  const quando = (iso: string) => (iso === hoje ? 'hoje' : iso === addDaysISO(hoje, -1) ? 'ontem' : porExtenso(iso, 'd MMM').replace('.', ''));

  return (
    <div data-tutorial="dashboard-content" className="text-[17px]">
      {estado === 'pronto' && <AvisoDoPlano />}
      {estado === 'pronto' ? <Painel dia={dia} numeros={numeros} tarde={tarde} navegar={setActiveView} /> : <AvisoDoDia dia={dia} />}
      {estado !== 'pronto' && estado !== 'sem-edital' && <div className="mt-5 empty:hidden"><AvisosMentor /></div>}

      {estado === 'pronto' && (
        <div className="mt-5 grid gap-5 lg:mt-6 lg:gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <AtividadesDoDia dia={dia} navegar={setActiveView} />
          <div className="contents min-w-0 flex-col gap-6 xl:flex">
            <div className="order-first empty:hidden xl:order-none"><AvisosMentor /></div>
            <SuaSemana semana={semana} tempo={estudos.tempoPorDia} hoje={hoje} />
          </div>
        </div>
      )}
      {(estado === 'pronto' || estado === 'pausado') && (
        <div className="mt-5 grid gap-5 lg:mt-6 lg:gap-6 xl:grid-cols-3">
          <AcertosPorMateria itens={estudos.acertosPorMateria} />
          <TempoPorMateria itens={estudos.tempoPorMateria} />
          <Card className="border-transparent bg-muted">
            <CardHeader><CardTitle>Últimos estudos</CardTitle></CardHeader>
            <CardContent>
              {estudos.ultimos.length === 0 ? <p className="text-muted-foreground">Seus estudos aparecem aqui.</p> : (
                <>
                  <ul>
                    {estudos.ultimos.map(({ id, titulo, materia, minutos, dia: quandoFoi }) => (
                      <li key={id} className="flex items-baseline justify-between gap-4 border-b border-foreground/10 py-2.5 first:pt-0">
                        <span className="min-w-0">
                          <span className="block break-words font-semibold leading-snug">{titulo}</span>
                          <span className="block text-base text-muted-foreground">{materia}, {quando(quandoFoi)}</span>
                        </span>
                        <span className="shrink-0 font-semibold">{formatarMinutos(minutos)}</span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="link mt-2 min-h-11" onClick={() => setActiveView('historico')}>Ver histórico</button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Inicio;
