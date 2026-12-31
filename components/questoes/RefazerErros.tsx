import React, { useState } from 'react';
import { useCadernoErrosStore } from '../../stores/useCadernoErrosStore';
import { useRevisoesStore } from '../../stores/useRevisoesStore';
import type { CadernoErro } from '../../types';
import { addDaysISO, getSaoPauloDateISO } from '../../utils/dateUtils';
import { BotaoConfirmar } from '../plano/ModalSimples';
import { toast } from '../Sonner';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';

interface RefazerErrosProps {
  /** Um só abre a anotação; vários viram uma sequência. */
  erros: CadernoErro[];
  /** Sem ele, a anotação só pode ser refeita. */
  onEditar?: (erro: CadernoErro) => void;
  onClose: () => void;
}

/** Mostra uma anotação por vez, com a resposta escondida até a pessoa pedir. */
const RefazerErros: React.FC<RefazerErrosProps> = ({ erros, onEditar, onClose }) => {
  const { updateErro, removeErro } = useCadernoErrosStore();
  const addRevisao = useRevisoesStore(state => state.addRevisao);
  const [posicao, setPosicao] = useState(0);
  const [aberta, setAberta] = useState(false);
  const [rever, setRever] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const erro = erros[posicao];
  const podeRever = !!erro.topicoId && !!erro.disciplinaId;

  const seguir = () => {
    if (posicao + 1 >= erros.length) return onClose();
    setPosicao(posicao + 1);
    setAberta(false);
    setRever(true);
  };
  const executar = async (acao: () => Promise<void>) => {
    setOcupado(true);
    try {
      await acao();
      seguir();
    } catch {
      // As stores já avisaram
    } finally {
      setOcupado(false);
    }
  };
  const resolver = () => executar(async () => {
    await updateErro(erro.id, { resolvido: true });
    if (!rever || !podeRever) return;
    // O erro já está resolvido: se a revisão falhar, a store avisa e a sequência continua
    await addRevisao({
      topico_id: erro.topicoId!,
      disciplinaId: erro.disciplinaId,
      conteudo: erro.assunto,
      data_prevista: addDaysISO(getSaoPauloDateISO(), 7),
      status: 'pendente',
      origem: 'erro',
      dificuldade: 'médio',
    }).then(() => toast.success('Revisão marcada para daqui a 7 dias.'), () => undefined);
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <div className="min-w-0">
          {erros.length > 1 && <p className="text-muted-foreground">{posicao + 1} de {erros.length}</p>}
          <h2 className="break-words text-2xl font-bold">{erro.assunto}</h2>
          <p className="text-muted-foreground">{erro.disciplina}{erro.topicoTitulo && erro.topicoTitulo !== erro.assunto && `, ${erro.topicoTitulo}`}</p>
        </div>
      </Modal.Header>
      <Modal.Body className="space-y-4 text-[17px]">
        <div>
          <h3 className="font-semibold">O que você errou</h3>
          <p className="mt-1 whitespace-pre-wrap break-words">{erro.descricao}</p>
        </div>
        {erro.observacoes && (aberta || erro.resolvido ? (
          <div className="rounded-xl bg-questoes-fundo px-4 py-3">
            <h3 className="font-semibold text-questoes">Como acertar</h3>
            <p className="mt-1 whitespace-pre-wrap break-words">{erro.observacoes}</p>
          </div>
        ) : (
          <button type="button" className="link min-h-11" onClick={() => setAberta(true)}>Ver como acertar</button>
        ))}
        {!erro.resolvido && podeRever && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={rever} onChange={e => setRever(e.target.checked)} className="h-5 w-5 accent-primary" />
            Se eu já souber, marcar uma revisão para daqui a 7 dias
          </label>
        )}
        {onEditar && (
          <div className="flex flex-wrap gap-x-6 border-t border-border pt-2">
            <button type="button" className="link min-h-11" onClick={() => onEditar(erro)}>Editar</button>
            <BotaoConfirmar key={erro.id} texto="Excluir" confirmar="Toque de novo para excluir" disabled={ocupado} onConfirmar={() => executar(() => removeErro(erro.id))} />
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        {erro.resolvido ? (
          <Button variant="outline" loading={ocupado} onClick={() => executar(() => updateErro(erro.id, { resolvido: false }))}>Voltar para refazer</Button>
        ) : (
          <>
            <Button variant="outline" disabled={ocupado} onClick={seguir}>Ainda erro</Button>
            <Button loading={ocupado} onClick={resolver}>Já sei</Button>
          </>
        )}
      </Modal.Footer>
    </div>
  );
};

export default RefazerErros;
