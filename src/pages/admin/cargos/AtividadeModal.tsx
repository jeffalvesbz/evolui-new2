import React, { useState } from 'react';
import { DIAS_SEMANA } from '../../../../components/TrilhaSemanal/types';
import { BaseModal, ModalBody, ModalFooter, ModalHeader } from '../../../../components/ui/BaseModal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Select } from '../../../../components/ui/Select';
import { Textarea } from '../../../../components/ui/Textarea';
import { MODALIDADE_LABEL, minutosPadrao, type DiaSemana, type ModalidadeMeta } from '../../../../utils/metasDiarias';
import { normalizarLink } from '../../../../utils/links';
import { formatarMinutos, type AtividadePlano, type MateriaPlano } from '../../../../utils/planoCargo';

const TEMPOS_RAPIDOS = [30, 60, 90];

interface AtividadeModalProps {
  materias: MateriaPlano[];
  dia: DiaSemana;
  atividade?: AtividadePlano;
  onClose: () => void;
  onSalvar: (dia: DiaSemana, dados: Omit<AtividadePlano, 'id'> & { id?: string }) => void;
}

const AtividadeModal: React.FC<AtividadeModalProps> = ({ materias, dia: diaInicial, atividade, onClose, onSalvar }) => {
  const [dia, setDia] = useState(diaInicial);
  const [materiaId, setMateriaId] = useState(atividade?.materiaId ?? materias[0].id);
  const [assuntoId, setAssuntoId] = useState(atividade?.assuntoId ?? '');
  const [modalidade, setModalidade] = useState<ModalidadeMeta>(atividade?.modalidade ?? 'teoria');
  const [minutos, setMinutos] = useState(String(atividade?.minutos ?? minutosPadrao(modalidade)));
  const [dica, setDica] = useState(atividade?.dica ?? '');
  const [link, setLink] = useState(atividade?.link ?? '');
  const [erroLink, setErroLink] = useState('');

  const materia = materias.find(m => m.id === materiaId);
  const temCaderno = !!(materia?.assuntos.find(a => a.id === assuntoId)?.caderno ?? materia?.caderno);
  const total = Number(minutos);
  const valido = Number.isInteger(total) && total >= 1 && total <= 1440;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    const endereco = normalizarLink(link);
    if (link.trim() && !endereco) {
      setErroLink('Confira o endereço. Ele precisa ser de um site, como tecconcursos.com.br/caderno.');
      return;
    }
    onSalvar(dia, {
      id: atividade?.id,
      materiaId,
      assuntoId: assuntoId || null,
      modalidade,
      minutos: total,
      dica: dica.trim() || undefined,
      link: endereco ?? undefined,
    });
  };

  return (
    <BaseModal isOpen onClose={onClose} size="lg">
      <ModalHeader onClose={onClose}>
        <h2 className="text-xl font-bold">{atividade ? 'Editar atividade' : 'Nova atividade'}</h2>
      </ModalHeader>
      <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          <Select
            label="Matéria"
            value={materiaId}
            onChange={e => {
              setMateriaId(e.target.value);
              setAssuntoId('');
            }}
            options={materias.map(m => ({ value: m.id, label: m.nome }))}
          />
          <Select
            label="Assunto"
            value={assuntoId}
            onChange={e => setAssuntoId(e.target.value)}
            options={[{ value: '', label: 'Matéria inteira' }, ...(materia?.assuntos ?? []).map(a => ({ value: a.id, label: a.nome }))]}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Tipo"
              value={modalidade}
              onChange={e => {
                const nova = e.target.value as ModalidadeMeta;
                // Só troca o tempo que ainda é o sugerido
                if (total === minutosPadrao(modalidade)) setMinutos(String(minutosPadrao(nova)));
                setModalidade(nova);
              }}
              options={Object.entries(MODALIDADE_LABEL).map(([value, label]) => ({ value, label }))}
            />
            <Input label="Minutos" type="number" inputMode="numeric" min={1} max={1440} value={minutos} onChange={e => setMinutos(e.target.value)} />
            <Select
              label="Dia"
              value={dia}
              onChange={e => setDia(e.target.value as DiaSemana)}
              options={DIAS_SEMANA.map(d => ({ value: d.id, label: d.nome }))}
            />
          </div>
          <div role="group" aria-label="Tempo sugerido" className="flex flex-wrap gap-2">
            {TEMPOS_RAPIDOS.map(m => (
              <Button key={m} type="button" size="sm" variant={total === m ? 'primary' : 'outline'} aria-pressed={total === m} onClick={() => setMinutos(String(m))}>
                {formatarMinutos(m)}
              </Button>
            ))}
          </div>
          <Textarea
            label="Dica para o aluno"
            placeholder="Ex.: resolva em modo aleatório e não passe do tempo."
            rows={3}
            maxLength={1000}
            value={dica}
            onChange={e => setDica(e.target.value)}
          />
          <Input
            label="Link"
            inputMode="url"
            placeholder="Aula, PDF ou outro material"
            helperText={
              modalidade !== 'questao' ? undefined
                : temCaderno ? 'O caderno já aparece para o aluno. Use este campo só para outro material.'
                  : 'Sem caderno ainda. Cadastre na aba Cadernos e ele vale para todas as metas de questões do assunto.'
            }
            maxLength={2000}
            value={link}
            error={erroLink || undefined}
            onChange={e => {
              setLink(e.target.value);
              setErroLink('');
            }}
          />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={!valido}>{atividade ? 'Salvar' : 'Adicionar'}</Button>
        </ModalFooter>
      </form>
    </BaseModal>
  );
};

export default AtividadeModal;
