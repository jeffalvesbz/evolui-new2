import React from 'react';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useUiStore } from '../stores/useUiStore';
import { MetaDiaria, MODALIDADE_LABEL, calcularAcertos, orientacaoDaMeta } from '../utils/metasDiarias';
import { formatarMinutos } from '../utils/planoCargo';
import { CheckIcon } from './icons';
import { toast } from './Sonner';
import { Button } from './ui/Button';

const formatarData = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

/** Começa o cronômetro da atividade, ou reabre o que já está contando para ela. */
const iniciar = (meta: MetaDiaria) => {
  const { sessaoAtual, iniciarSessao, retomarSessao } = useEstudosStore.getState();
  if (sessaoAtual?.metaId === meta.id) {
    retomarSessao();
    if (useUiStore.getState().isTimerMinimized) useUiStore.getState().toggleTimerMinimized();
    return;
  }
  if (sessaoAtual) {
    toast.warning('Encerre o cronômetro em andamento antes de começar outra atividade.');
    return;
  }
  iniciarSessao(
    { id: meta.topico_id ?? `meta-${meta.id}`, nome: meta.titulo, disciplinaId: meta.disciplina_id ?? undefined },
    'cronometro',
    { origemTrilha: meta.origem === 'trilha', metaId: meta.id }
  );
};

/** Dica e botões da atividade aberta. */
const Detalhe: React.FC<{ meta: MetaDiaria; onEditar: () => void }> = ({ meta, onEditar }) => {
  const emAndamento = useEstudosStore(state => state.sessaoAtual?.metaId === meta.id);
  const propria = useMetasStore(state => (meta.chave_origem ? state.orientacoes[meta.chave_origem] : undefined));
  const cadernos = useMetasStore(state => state.cadernos);
  const { caderno, dica, link } = orientacaoDaMeta(meta, propria, cadernos);
  const externo =
    'inline-flex min-h-12 items-center rounded-full border-2 border-foreground px-6 font-semibold transition-colors hover:bg-muted';
  return (
    <>
      {dica && <p className="mt-3 max-w-prose whitespace-pre-line break-words">{dica}</p>}
      <div className="mb-2 mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => iniciar(meta)}>{emAndamento ? 'Continuar' : 'Começar'}</Button>
        {caderno && <a href={caderno} target="_blank" rel="noopener noreferrer" className={externo}>Abrir caderno</a>}
        {link && <a href={link} target="_blank" rel="noopener noreferrer" className={externo}>Abrir material</a>}
        <button type="button" className="link min-h-12 px-2" onClick={onEditar}>Mudar tempo</button>
      </div>
    </>
  );
};

interface ItemMetaProps {
  meta: MetaDiaria;
  numero: number;
  hoje: string;
  aberta: boolean;
  onAbrir: () => void;
  onEditar: () => void;
}

const ItemMeta: React.FC<ItemMetaProps> = ({ meta, numero, hoje, aberta, onAbrir, onEditar }) => {
  const sessoes = useEstudosStore(state => state.sessoes);
  const concluir = useUiStore(state => state.openMetaModal);
  const { desfazerConclusao, ocupado } = useMetasStore();
  const feita = meta.status === 'concluida';
  const acertos = calcularAcertos(sessoes, meta.topico_id);
  const detalhes = [
    meta.disciplina_nome,
    MODALIDADE_LABEL[meta.modalidade].toLowerCase(),
    acertos !== null && `${acertos}% de acertos`,
    !feita && meta.data_original > hoje && 'adiantada',
  ].filter(Boolean).join(', ');

  return (
    <li className="flex items-start gap-3 border-b border-border py-3.5 sm:gap-4">
      <button
        type="button"
        disabled={feita && ocupado}
        onClick={() => (feita ? desfazerConclusao(meta.id) : concluir(meta.id))}
        aria-label={`${feita ? 'Desfazer' : 'Concluir'} ${meta.titulo}`}
        title={feita ? 'Desfazer' : 'Concluir'}
        className="group flex h-12 w-10 shrink-0 items-center justify-center sm:w-12"
      >
        <span
          className={`flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 text-[15px] font-bold tabular-nums transition-colors ${
            feita
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-destructive text-destructive group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground'
          }`}
        >
          <span className={feita ? '' : 'group-hover:hidden'}>{numero}</span>
          {!feita && <CheckIcon className="hidden h-4 w-4 group-hover:block" weight="bold" />}
        </span>
      </button>
      <div className="min-w-0 flex-1 pt-1.5">
        <div className={`flex items-baseline justify-between gap-x-5 ${feita ? 'text-muted-foreground' : ''}`}>
          <h2 className={`min-w-0 break-words font-bold leading-tight tracking-[-0.015em] ${aberta ? 'text-[26px] sm:text-3xl' : 'text-lg sm:text-[21px]'}`}>
            {feita ? meta.titulo : (
              <button type="button" onClick={onAbrir} aria-expanded={aberta} className="text-left tracking-[inherit]">{meta.titulo}</button>
            )}
          </h2>
          <span className="shrink-0 font-semibold">{formatarMinutos(meta.minutos)}</span>
        </div>
        <p className="mt-0.5 text-muted-foreground">
          {detalhes}
          {!feita && !meta.presa && meta.data_original < hoje && (
            <span className="font-semibold text-destructive">, atrasada desde {formatarData(meta.data_original)}</span>
          )}
        </p>
        {aberta && <Detalhe meta={meta} onEditar={onEditar} />}
      </div>
    </li>
  );
};

interface FilaMetasProps {
  /** Feitas primeiro, depois o que falta. */
  metas: MetaDiaria[];
  hoje: string;
  /** undefined abre a primeira que falta; null deixa todas fechadas. */
  abertaId: string | null | undefined;
  onAbrir: (id: string | null) => void;
  onEditar: (meta: MetaDiaria) => void;
}

/** As atividades do dia, em ordem. Só uma fica aberta por vez. */
const FilaMetas: React.FC<FilaMetasProps> = ({ metas, hoje, abertaId, onAbrir, onEditar }) => {
  const primeira = metas.find(m => m.status === 'pendente')?.id;
  const escolhida = metas.some(m => m.id === abertaId && m.status === 'pendente') ? abertaId : abertaId === null ? null : primeira;
  return (
    <ol aria-label="Atividades de hoje" className="border-t-2 border-foreground">
      {metas.map((meta, i) => (
        <ItemMeta
          key={meta.id}
          meta={meta}
          numero={i + 1}
          hoje={hoje}
          aberta={meta.id === escolhida}
          onAbrir={() => onAbrir(meta.id === escolhida ? null : meta.id)}
          onEditar={() => onEditar(meta)}
        />
      ))}
    </ol>
  );
};

export default FilaMetas;
