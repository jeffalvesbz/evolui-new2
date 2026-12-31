import React, { useState } from 'react';
import { useDailyGoalStore } from '../stores/useDailyGoalStore';
import { useMetasStore } from '../stores/useMetasStore';
import { DIAS, DiaSemana, MetaDiaria, MinutosPorDia, MODALIDADE_LABEL, ModalidadeMeta } from '../utils/metasDiarias';
import type { AtividadeCiclo } from '../utils/motorCiclo';
import { formatarMinutos, opcoesTempoDia } from '../utils/planoCargo';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';

const DIA_LABEL: Record<DiaSemana, string> = {
  seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo',
};

const LIMITES_TEORIA = [1, 2, 3, 4, 5, 6];

export const HorasModal: React.FC<{ onClose: () => void; sugestao?: MinutosPorDia | null }> = ({ onClose, sugestao }) => {
  const { minutosPorDia, limiteTeoria, salvarRotina, ocupado } = useMetasStore();
  const goalMinutes = useDailyGoalStore(state => state.goalMinutes);
  const [minutos, setMinutos] = useState(
    () => Object.fromEntries(DIAS.map(d => [d, sugestao?.[d] ?? minutosPorDia?.[d] ?? goalMinutes])) as MinutosPorDia
  );
  const [limite, setLimite] = useState(String(limiteTeoria ?? ''));

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await salvarRotina(minutos, Number(limite) || null)) onClose();
  };

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-2xl font-bold">Horas por dia</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {sugestao && 'Já preenchemos com o tempo que termina o plano antes da prova. Mude o que quiser. '}
          Ao salvar, suas atividades se ajustam a esse tempo.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {DIAS.map(dia => (
            <Select
              key={dia}
              id={`tempo-${dia}`}
              label={DIA_LABEL[dia]}
              value={String(minutos[dia])}
              onChange={e => setMinutos(m => ({ ...m, [dia]: Number(e.target.value) }))}
              options={opcoesTempoDia(minutos[dia])}
            />
          ))}
        </div>
        <Select
          id="limite-teoria"
          label="Matérias de teoria por dia"
          helperText="Vale para teoria e lei seca. Questões e revisões ficam livres."
          value={limite}
          onChange={e => setLimite(e.target.value)}
          options={[
            { value: '', label: 'Sem limite' },
            ...LIMITES_TEORIA.map(n => ({ value: String(n), label: n === 1 ? '1 matéria' : `Até ${n} matérias` })),
          ]}
        />
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

export const PausarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { pausar, ocupado } = useMetasStore();
  return (
    <>
      <Modal.Header onClose={onClose}>
        <h2 className="text-2xl font-bold">Pausar o plano?</h2>
      </Modal.Header>
      <Modal.Body className="space-y-3 text-[15px]">
        <p>Nada atrasa enquanto o plano estiver pausado. Quando você retomar, as atividades vão para a frente pelos dias parados.</p>
        <p className="text-muted-foreground">As revisões e a data da prova não mudam.</p>
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button loading={ocupado} onClick={async () => { if (await pausar()) onClose(); }}>Pausar plano</Button>
      </Modal.Footer>
    </>
  );
};

export const EditarModal: React.FC<{ meta: MetaDiaria; onClose: () => void }> = ({ meta, onClose }) => {
  const { editarMeta, ocupado } = useMetasStore();
  const [modalidade, setModalidade] = useState<ModalidadeMeta>(meta.modalidade);
  const [minutos, setMinutos] = useState(String(meta.minutos));
  const [erro, setErro] = useState('');

  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    const valor = Number(minutos);
    if (!Number.isInteger(valor) || valor < 1 || valor > 1440) return setErro('Informe de 1 a 1440 minutos.');
    if (await editarMeta(meta.id, { modalidade, minutos: valor })) onClose();
  };

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-2xl font-bold break-words">{meta.titulo}</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <Select
          id="editar-modalidade"
          label="Tipo"
          value={modalidade}
          onChange={e => setModalidade(e.target.value as ModalidadeMeta)}
          options={Object.entries(MODALIDADE_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Input id="editar-minutos" label="Minutos" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>Salvar</Button>
      </Modal.Footer>
    </form>
  );
};

/** O que está marcado para o próximo dia: metas já gravadas e atividades que o ciclo ainda vai pôr na fila. */
export interface ProximoDia {
  nome: string;
  metas: MetaDiaria[];
  atividades: AtividadeCiclo[];
}

export const AdiantarModal: React.FC<{ proximo: ProximoDia; onClose: () => void }> = ({ proximo, onClose }) => {
  const { adiantar, ocupado } = useMetasStore();
  const [escolhidas, setEscolhidas] = useState<Set<string>>(new Set());
  const itens = [
    ...proximo.metas.map(m => ({ id: m.id, titulo: m.titulo, disciplina: m.disciplina_nome, tipo: MODALIDADE_LABEL[m.modalidade], minutos: m.minutos })),
    ...proximo.atividades.map(a => ({ id: a.topicoId, titulo: a.titulo, disciplina: a.disciplinaNome, tipo: MODALIDADE_LABEL.teoria, minutos: a.minutos })),
  ];
  const total = itens.reduce((t, i) => t + (escolhidas.has(i.id) ? i.minutos : 0), 0);

  const alternar = (id: string) =>
    setEscolhidas(atual => {
      const nova = new Set(atual);
      if (!nova.delete(id)) nova.add(id);
      return nova;
    });

  const trazer = async () => {
    const ok = await adiantar(
      proximo.metas.filter(m => escolhidas.has(m.id)).map(m => m.id),
      proximo.atividades.filter(a => escolhidas.has(a.topicoId))
    );
    if (ok) onClose();
  };

  return (
    <>
      <Modal.Header onClose={onClose}>
        <h2 className="text-2xl font-bold">Adiantar {proximo.nome}</h2>
      </Modal.Header>
      <Modal.Body>
        <p className="text-muted-foreground">Escolha o que quer trazer para hoje.</p>
        <ul className="mt-4 border-t-2 border-foreground">
          {itens.map(item => (
            <li key={item.id} className="border-b border-border">
              <label className="flex cursor-pointer items-center gap-4 py-3">
                <input type="checkbox" className="h-6 w-6 shrink-0 accent-primary" checked={escolhidas.has(item.id)} onChange={() => alternar(item.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{item.titulo}</span>
                  <span className="block text-muted-foreground">{[item.disciplina, item.tipo.toLowerCase()].filter(Boolean).join(', ')}</span>
                </span>
                <span className="shrink-0 font-semibold">{formatarMinutos(item.minutos)}</span>
              </label>
            </li>
          ))}
        </ul>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={escolhidas.size === 0} loading={ocupado} onClick={trazer}>
          Trazer para hoje{total > 0 ? ` (${formatarMinutos(total)})` : ''}
        </Button>
      </Modal.Footer>
    </>
  );
};
