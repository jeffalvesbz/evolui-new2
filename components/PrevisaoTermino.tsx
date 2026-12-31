import React, { useMemo, useState } from 'react';
import { differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { parseLocalDateISO } from '../utils/dateUtils';
import { pausadoDesde } from '../utils/metasDiarias';
import { formatarMinutos } from '../utils/planoCargo';
import { preverTermino, somarSemana, type Previsao } from '../utils/previsao';
import { HorasModal } from './FilaMetas';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Skeleton } from './ui/Skeleton';

const porExtenso = (iso: string, hoje: string) =>
  format(parseLocalDateISO(iso), iso.slice(0, 4) === hoje.slice(0, 4) ? "d 'de' MMMM" : "d 'de' MMM 'de' yyyy", { locale: ptBR });
const duracao = (minutos: number) => formatarMinutos(Math.round(minutos));
/** Totais grandes ficam mais fáceis de ler sem os minutos. */
const horas = (minutos: number) => (minutos < 600 ? duracao(minutos) : `${Math.round(minutos / 60)}h`);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const comparacao = (termino: string | null, prova: string, hoje: string): { texto: string; tarde: boolean } => {
  if (!prova) return { texto: 'Defina a data da prova para comparar.', tarde: false };
  if (prova <= hoje) return { texto: 'A data da prova já chegou. Atualize-a para comparar.', tarde: false };
  if (!termino) return { texto: 'Bem depois da prova', tarde: true };
  const dias = differenceInCalendarDays(parseLocalDateISO(prova), parseLocalDateISO(termino));
  if (dias === 0) return { texto: 'No dia da prova', tarde: true };
  return { texto: `${plural(Math.abs(dias), 'dia', 'dias')} ${dias > 0 ? 'antes' : 'depois'} da prova`, tarde: dias < 0 };
};

const Resultado: React.FC<{ previsao: Previsao; prova: string; hoje: string; onAjustar: () => void }> = ({ previsao, prova, hoje, onAjustar }) => {
  const { termino, terminoPeloPlano, atrasado, sugestao, ritmoReal, ritmoSemanal, planoSemanal } = previsao;
  const { texto, tarde } = comparacao(termino, prova, hoje);
  const planoBasta = atrasado && terminoPeloPlano !== null && terminoPeloPlano < prova;
  return (
    <>
      <p className="mt-2 font-display text-2xl font-bold">{termino ? porExtenso(termino, hoje) : 'Mais de 5 anos'}</p>
      <p className={`mt-0.5 text-[15px] ${tarde ? 'font-medium text-destructive' : 'text-muted-foreground'}`}>{texto}</p>

      <p className="mt-3 border-t border-border pt-3 text-sm">
        {plural(previsao.faltam, 'assunto falta', 'assuntos faltam')} de {previsao.totalAssuntos}, cerca de {horas(previsao.minutosRestantes)} de estudo.
      </p>

      {atrasado && (
        <p className="mt-2 text-sm">
          {planoBasta
            ? `Você estuda ${horas(ritmoSemanal)} por semana. Cumprindo seu plano, de ${horas(planoSemanal)}, termina em ${porExtenso(terminoPeloPlano, hoje)}.`
            : sugestao
              ? `Para terminar antes da prova, estude ${horas(somarSemana(sugestao))} por semana. Seu plano prevê ${horas(planoSemanal)}.`
              : 'Só aumentar as horas dos seus dias de estudo não basta. Use os dias de folga ou deixe assuntos menos cobrados para o fim.'}
        </p>
      )}
      {atrasado && !planoBasta && (
        <Button size="sm" className="mt-3" onClick={onAjustar}>{sugestao ? 'Ver horas por dia' : 'Mudar minutos por dia'}</Button>
      )}

      <details className="mt-3 text-sm text-muted-foreground">
        <summary className="cursor-pointer">Como é calculado</summary>
        <p className="pt-1">
          {previsao.mediaPropria
            ? `Cada assunto conta ${duracao(previsao.minutosPorAssunto)}, sua média nos que já terminou.`
            : `Cada assunto conta ${duracao(previsao.minutosPorAssunto)}, até você terminar 3 assuntos com tempo registrado.`}
          {' '}
          {ritmoReal
            ? `O ritmo é o das suas últimas semanas: ${horas(ritmoSemanal)} por semana.`
            : `O ritmo é o do seu plano, ${horas(planoSemanal)} por semana, até você ter duas semanas de estudo registradas.`}
        </p>
      </details>
    </>
  );
};

/** Quando o plano acaba no ritmo atual e se dá tempo antes da prova. */
const PrevisaoTermino: React.FC = () => {
  const edital = useEditalStore(state => state.editalAtivo);
  const bloqueado = useSubscriptionStore(state => !state.canAccessPlanning());
  const { disciplinas, loading: carregandoDisciplinas } = useDisciplinasStore();
  const sessoes = useEstudosStore(state => state.sessoes);
  const carregandoSessoes = useEstudosStore(state => state.loading);
  const { studyPlanId, metas, minutosPorDia, pausas, hoje, erro, loading: carregandoMetas } = useMetasStore();
  const [horasAbertas, setHorasAbertas] = useState(false);

  const prova = (edital?.data_alvo ?? '').split('T')[0];
  const previsao = useMemo(
    () => preverTermino({ disciplinas, sessoes, metas, minutosPorDia, prova: prova || null, hoje, pausas }),
    [disciplinas, sessoes, metas, minutosPorDia, prova, hoje, pausas]
  );

  if (!edital || bloqueado || erro) return null;
  const carregando =
    studyPlanId !== edital.id || carregandoDisciplinas || carregandoSessoes || (carregandoMetas && !minutosPorDia);
  const semAssuntos = !disciplinas.some(d => !d.is_deck_only && d.topicos?.length);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Previsão de término</h2>
      {carregando ? (
        <Skeleton className="mt-3 h-24 w-full rounded-xl" />
      ) : semAssuntos ? (
        <p className="mt-2 text-[15px] text-muted-foreground">Cadastre os assuntos do edital para ver quando o plano termina.</p>
      ) : !previsao ? (
        <>
          <p className="mt-2 text-[15px] text-muted-foreground">Informe quanto estuda por dia para ver quando o plano termina.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setHorasAbertas(true)}>Definir minutos por dia</Button>
        </>
      ) : previsao.faltam === 0 ? (
        <p className="mt-2 text-[15px]">Você terminou os {previsao.totalAssuntos} assuntos do plano. Agora é manter as revisões e as questões.</p>
      ) : (
        <>
          {pausadoDesde(pausas) && <p className="mt-1 text-sm text-muted-foreground">Se você retomar o plano hoje:</p>}
          <Resultado previsao={previsao} prova={prova} hoje={hoje} onAjustar={() => setHorasAbertas(true)} />
        </>
      )}

      <Modal isOpen={horasAbertas} onClose={() => setHorasAbertas(false)} size="md">
        {horasAbertas && <HorasModal sugestao={previsao?.sugestao} onClose={() => setHorasAbertas(false)} />}
      </Modal>
    </section>
  );
};

export default PrevisaoTermino;
