import React, { useMemo } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { sortTopicosPorNumero } from '../../utils/sortTopicos';
import { Select } from '../ui/Select';

interface EscolherAssuntoProps {
  id: string;
  disciplinaId: string;
  topicoId: string;
  onChange: (disciplinaId: string, topicoId: string) => void;
  className?: string;
}

/** Matéria e, dentro dela, o assunto do edital. */
const EscolherAssunto: React.FC<EscolherAssuntoProps> = ({ id, disciplinaId, topicoId, onChange, className }) => {
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const doEdital = useMemo(() => disciplinas.filter(d => !d.is_deck_only), [disciplinas]);
  const topicos = useMemo(
    () => sortTopicosPorNumero(doEdital.find(d => d.id === disciplinaId)?.topicos ?? []) as { id: string; titulo: string }[],
    [doEdital, disciplinaId]
  );
  return (
    <div className={className}>
      <Select
        id={`${id}-materia`}
        label="Matéria"
        placeholder="Selecione"
        value={disciplinaId}
        onChange={e => onChange(e.target.value, '')}
        options={doEdital.map(d => ({ value: d.id, label: d.nome }))}
      />
      <Select
        id={`${id}-assunto`}
        label="Assunto"
        placeholder="Selecione"
        value={topicoId}
        disabled={!disciplinaId}
        onChange={e => onChange(disciplinaId, e.target.value)}
        options={topicos.map(t => ({ value: t.id, label: t.titulo }))}
      />
    </div>
  );
};

export default EscolherAssunto;
