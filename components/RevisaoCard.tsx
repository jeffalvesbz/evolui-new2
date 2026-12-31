import React, { useMemo } from 'react';
import { differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import type { Revisao } from '../types';
import { getSaoPauloDateISO, parseLocalDateISO } from '../utils/dateUtils';
import { CheckCircle2Icon, Trash2Icon } from './icons';
import { Button } from './ui/Button';

interface RevisaoCardProps {
  revisao: Revisao;
  onConcluir: (id: string, resultado: 'acertou' | 'errou' | 'adiou', novaDificuldade?: 'facil' | 'medio' | 'dificil') => void;
  onReagendar: (id: string, dias: number) => void;
  onRemover: (id: string) => void;
}

const ORIGEM: Record<string, string> = { flashcard: 'Flashcard', erro: 'Caderno de erros', manual: 'Criada por você', teorica: 'Teoria' };

const descreverPrazo = (dias: number, data: Date) => {
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Amanhã';
  if (dias === -1) return 'Atrasada desde ontem';
  if (dias < 0) return `Atrasada há ${-dias} dias`;
  return format(data, "EEEE, d 'de' MMMM", { locale: ptBR });
};

const RevisaoCard: React.FC<RevisaoCardProps> = ({ revisao, onConcluir, onReagendar, onRemover }) => {
  const findTopicById = useDisciplinasStore(state => state.findTopicById);
  const info = useMemo(() => findTopicById(revisao.topico_id), [findTopicById, revisao.topico_id]);
  const titulo = info?.topico?.titulo || revisao.conteudo;
  const concluida = revisao.status === 'concluida';
  const data = parseLocalDateISO(revisao.data_prevista.slice(0, 10));
  const dias = differenceInCalendarDays(data, parseLocalDateISO(getSaoPauloDateISO()));

  return (
    <li className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:gap-5">
      <div className="min-w-0 flex-1">
        <p className={`break-words font-semibold leading-snug ${concluida ? 'text-muted-foreground line-through' : ''}`}>{titulo}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          {!concluida && <span className={dias < 0 ? 'font-medium text-destructive' : 'text-foreground'}>{descreverPrazo(dias, data)}</span>}
          {info?.disciplina?.nome && <span>{info.disciplina.nome}</span>}
          <span>{ORIGEM[revisao.origem] ?? 'Revisão'}</span>
          {revisao.dificuldade && <span className="first-letter:uppercase">{revisao.dificuldade}</span>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
        {concluida ? (
          <CheckCircle2Icon className="h-6 w-6 text-success" weight="fill" />
        ) : (
          <>
            <Button size="sm" onClick={() => onConcluir(revisao.id, 'acertou')} aria-label={`Revisei ${titulo}`}>Revisei</Button>
            <Button size="sm" variant="outline" onClick={() => onConcluir(revisao.id, 'errou')} aria-label={`Preciso rever ${titulo}`}>Preciso rever</Button>
            <select
              value=""
              onChange={e => onReagendar(revisao.id, Number(e.target.value))}
              aria-label={`Adiar ${titulo}`}
              className="h-9 w-20 rounded-lg sm:w-24 border border-border bg-card px-2 text-sm font-medium"
            >
              <option value="" disabled>Adiar</option>
              {[1, 3, 7, 15].map(d => <option key={d} value={d}>{d === 1 ? '1 dia' : `${d} dias`}</option>)}
            </select>
          </>
        )}
        <button
          type="button"
          onClick={() => window.confirm('Excluir esta revisão?') && onRemover(revisao.id)}
          aria-label={`Excluir ${titulo}`}
          title="Excluir"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2Icon className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
};

export default RevisaoCard;
