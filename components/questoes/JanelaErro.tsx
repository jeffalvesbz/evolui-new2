import React, { useState } from 'react';
import { useCadernoErrosStore } from '../../stores/useCadernoErrosStore';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import type { CadernoErro } from '../../types';
import { getSaoPauloDateISO } from '../../utils/dateUtils';
import ModalSimples from '../plano/ModalSimples';
import { toast } from '../Sonner';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import EscolherAssunto from './EscolherAssunto';

interface JanelaErroProps {
  /** Sem erro, é uma anotação nova. */
  erro?: CadernoErro;
  inicial?: { disciplinaId: string; topicoId: string };
  onClose: () => void;
}

/** Anota ou edita um erro do caderno. */
const JanelaErro: React.FC<JanelaErroProps> = ({ erro, inicial, onClose }) => {
  const { addErro, updateErro } = useCadernoErrosStore();
  const [assunto, setAssunto] = useState({ disciplinaId: erro?.disciplinaId ?? inicial?.disciplinaId ?? '', topicoId: erro?.topicoId ?? inicial?.topicoId ?? '' });
  const [titulo, setTitulo] = useState(erro?.assunto ?? '');
  const [descricao, setDescricao] = useState(erro?.descricao ?? '');
  const [observacoes, setObservacoes] = useState(erro?.observacoes ?? '');
  const [data, setData] = useState(erro?.data.slice(0, 10) ?? getSaoPauloDateISO());
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const salvar = async () => {
    const disciplina = useDisciplinasStore.getState().disciplinas.find(d => d.id === assunto.disciplinaId);
    const topico = disciplina?.topicos.find(t => t.id === assunto.topicoId);
    if (!disciplina || !topico) return setAviso('Escolha a matéria e o assunto.');
    if (!descricao.trim()) return setAviso('Escreva o que você errou.');
    if (!data) return setAviso('Escolha o dia.');
    const dados = {
      disciplina: disciplina.nome,
      disciplinaId: disciplina.id,
      topicoId: topico.id,
      topicoTitulo: topico.titulo,
      assunto: titulo.trim() || topico.titulo,
      descricao: descricao.trim(),
      observacoes: observacoes.trim(),
      data,
    };
    setOcupado(true);
    try {
      if (erro) await updateErro(erro.id, dados);
      else await addErro({ ...dados, resolvido: false });
      toast.success(erro ? 'Anotação salva.' : 'Erro anotado.');
      onClose();
    } catch {
      // A store já avisou
      setOcupado(false);
    }
  };

  return (
    <ModalSimples titulo={erro ? 'Editar anotação' : 'Anotar um erro'} onClose={onClose} onEnviar={salvar} onMudar={() => setAviso('')} enviar="Salvar" ocupado={ocupado}>
      <EscolherAssunto id="erro" {...assunto} onChange={(disciplinaId, topicoId) => setAssunto({ disciplinaId, topicoId })} className="grid gap-4 sm:grid-cols-2" />
      <Textarea id="erro-descricao" label="O que você errou" rows={3} value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Ex.: confundi &quot;se&quot; com &quot;somente se&quot;" />
      <Textarea id="erro-observacoes" label="Como acertar na próxima (opcional)" rows={3} value={observacoes} onChange={e => setObservacoes(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="erro-titulo" label="Título (opcional)" value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Sem título, usa o assunto" />
        <Input id="erro-data" label="Dia" type="date" max={getSaoPauloDateISO()} value={data} onChange={e => setData(e.target.value)} />
      </div>
      {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
    </ModalSimples>
  );
};

export default JanelaErro;
