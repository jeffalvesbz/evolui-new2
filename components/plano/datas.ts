import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { addDaysISO, parseLocalDateISO } from '../../utils/dateUtils';
import { emPausa, type Pausa } from '../../utils/metasDiarias';

export const porExtenso = (iso: string, formato = "d 'de' MMMM") => format(parseLocalDateISO(iso), formato, { locale: ptBR });

export const nomeDoDia = (iso: string) => porExtenso(iso, 'EEEE').replace('-feira', '').replace(/^./, c => c.toUpperCase());

/** "Hoje", "Amanhã" ou "Sexta, 2 de janeiro". */
export const diaRelativo = (iso: string, hoje: string) =>
  iso === hoje ? 'Hoje' : iso === addDaysISO(hoje, 1) ? 'Amanhã' : `${nomeDoDia(iso)}, ${porExtenso(iso)}`;

/** Dias em que dá para colocar uma atividade, a partir de hoje. */
export const opcoesDeDia = (hoje: string, pausas: Pausa[], incluir?: string) => {
  const dias = Array.from({ length: 28 }, (_, i) => addDaysISO(hoje, i)).filter(dia => !emPausa(pausas, dia));
  if (incluir && incluir >= hoje && !dias.includes(incluir)) dias.push(incluir);
  return dias.map(value => ({ value, label: diaRelativo(value, hoje) }));
};
