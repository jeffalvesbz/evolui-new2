import React, { useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { MODALIDADE_LABEL, minutosPadrao, type ModalidadeMeta } from '../../utils/metasDiarias';
import type { ItemSemana } from '../../utils/semana';
import { sortTopicosPorNumero } from '../../utils/sortTopicos';
import type { Topico } from '../../types';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { diaRelativo, opcoesDeDia } from './datas';
import ModalSimples, { BotaoConfirmar } from './ModalSimples';

const TIPOS = Object.entries(MODALIDADE_LABEL).map(([value, label]) => ({ value, label }));
const minutosValidos = (texto: string) => {
  const n = Number(texto);
  return Number.isInteger(n) && n >= 1 && n <= 1440 ? n : null;
};
const ERRO_MINUTOS = 'Informe de 1 a 1440 minutos.';

/** Muda o dia, o tipo e o tempo de uma atividade. As que o ciclo ainda não pôs na fila só mudam de dia. */
export const AtividadeModal: React.FC<{ item: ItemSemana; onClose: () => void }> = ({ item, onClose }) => {
  const { editarMeta, mover, soltar, tirar, ocupado, hoje, pausas, motorAtivo } = useMetasStore();
  const { meta, atividade } = item;
  const diaAtual = meta?.data_planejada ?? atividade!.data;
  const [dia, setDia] = useState(diaAtual);
  const [modalidade, setModalidade] = useState<ModalidadeMeta>(item.modalidade);
  const [minutos, setMinutos] = useState(String(item.minutos));
  const [erro, setErro] = useState('');

  const salvar = async () => {
    const data = dia !== diaAtual ? dia : undefined;
    if (!meta) {
      if (!data || (await mover([], [atividade!], data))) onClose();
      return;
    }
    const total = minutosValidos(minutos);
    if (!total) return setErro(ERRO_MINUTOS);
    if (await editarMeta(meta.id, { modalidade, minutos: total, data })) onClose();
  };
  const fechando = (acao: Promise<boolean>) => acao.then(ok => ok && onClose());

  return (
    <ModalSimples
      titulo={item.titulo}
      onClose={onClose}
      onEnviar={salvar}
      onMudar={() => setErro('')}
      enviar="Salvar"
      ocupado={ocupado}
      extra={meta && <BotaoConfirmar texto="Tirar do plano" confirmar="Tirar mesmo?" disabled={ocupado} onConfirmar={() => fechando(tirar(meta.id))} />}
    >
      {item.materia && <p className="text-muted-foreground">{item.materia}</p>}
      {motorAtivo && (
        <div>
          <Select id="atividade-dia" label="Dia" value={dia} onChange={e => setDia(e.target.value)} options={opcoesDeDia(hoje, pausas, diaAtual)} />
          {meta?.presa && (
            <p className="mt-1 text-base text-muted-foreground">
              Presa em {diaRelativo(diaAtual, hoje).toLowerCase()}.{' '}
              <button type="button" className="link min-h-11" disabled={ocupado} onClick={() => fechando(soltar(meta.id))}>Soltar deste dia</button>
            </p>
          )}
        </div>
      )}
      {meta && (
        <div className="grid grid-cols-2 gap-3">
          <Select id="editar-modalidade" label="Tipo" value={modalidade} onChange={e => setModalidade(e.target.value as ModalidadeMeta)} options={TIPOS} />
          <Input id="editar-minutos" label="Minutos" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
        </div>
      )}
      {!meta && <p className="text-base text-muted-foreground">Vem do seu ciclo. Se você mudar o dia, ela fica presa nele.</p>}
      {erro && <p role="alert" className="text-base text-destructive">{erro}</p>}
    </ModalSimples>
  );
};

export const AcrescentarModal: React.FC<{ dia: string; onClose: () => void }> = ({ dia: diaInicial, onClose }) => {
  const { acrescentar, ocupado, hoje, pausas } = useMetasStore();
  const materias = useDisciplinasStore(state => state.disciplinas).filter(d => !d.is_deck_only && d.topicos.length > 0);
  const opcoes = opcoesDeDia(hoje, pausas);
  const [dia, setDia] = useState(opcoes.some(o => o.value === diaInicial) ? diaInicial : opcoes[0]?.value ?? hoje);
  const [materiaId, setMateriaId] = useState(materias[0]?.id ?? '');
  const [topicoId, setTopicoId] = useState('');
  const [modalidade, setModalidade] = useState<ModalidadeMeta>('teoria');
  const [minutos, setMinutos] = useState(String(minutosPadrao('teoria')));
  const [erro, setErro] = useState('');

  if (materias.length === 0) {
    return <ModalSimples titulo="Acrescentar atividade" onClose={onClose}><p>Cadastre os assuntos primeiro, em Matérias.</p></ModalSimples>;
  }
  const assuntos = sortTopicosPorNumero(materias.find(m => m.id === materiaId)?.topicos ?? []) as Topico[];

  const salvar = async () => {
    const total = minutosValidos(minutos);
    if (!topicoId) return setErro('Escolha o assunto.');
    if (!total) return setErro(ERRO_MINUTOS);
    if (await acrescentar({ topicoId, modalidade, minutos: total, data: dia })) onClose();
  };
  return (
    <ModalSimples titulo="Acrescentar atividade" onClose={onClose} onEnviar={salvar} onMudar={() => setErro('')} enviar="Acrescentar" ocupado={ocupado}>
      <Select id="nova-dia" label="Dia" value={dia} onChange={e => setDia(e.target.value)} options={opcoes} />
      <Select id="nova-materia" label="Matéria" value={materiaId} onChange={e => { setMateriaId(e.target.value); setTopicoId(''); }} options={materias.map(m => ({ value: m.id, label: m.nome }))} />
      <Select id="nova-assunto" label="Assunto" value={topicoId} onChange={e => setTopicoId(e.target.value)}
        options={[{ value: '', label: 'Escolha' }, ...assuntos.map(t => ({ value: t.id, label: t.titulo }))]} />
      <div className="grid grid-cols-2 gap-3">
        <Select id="nova-tipo" label="Tipo" value={modalidade} options={TIPOS}
          onChange={e => { const m = e.target.value as ModalidadeMeta; setModalidade(m); setMinutos(String(minutosPadrao(m))); }} />
        <Input id="nova-minutos" label="Minutos" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
      </div>
      {erro && <p role="alert" className="text-base text-destructive">{erro}</p>}
    </ModalSimples>
  );
};
