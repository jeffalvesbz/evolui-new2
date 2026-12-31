import { useMemo } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { diasEntre } from '../../utils/metasDiarias';
import { preverTermino } from '../../utils/previsao';
import { porExtenso } from '../plano/datas';
import { plural, type Numero } from './pecas';

/** Término previsto comparado com a prova. */
export const usePrevisao = (): { numero: Numero | null; tarde: boolean } => {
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
