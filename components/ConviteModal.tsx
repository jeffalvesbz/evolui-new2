import React, { useState } from 'react';
import { entrarNoCargo, verConvite, type Convite } from '../services/convitesService';
import { useEditalStore } from '../stores/useEditalStore';
import { useModalStore } from '../stores/useModalStore';
import { limparCodigo, TAMANHO_CODIGO } from '../utils/convite';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import { getSegundaISO } from '../utils/metasDiarias';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';

const formatarData = (iso: string) => iso.split('-').reverse().join('/');
const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const Conteudo: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [codigo, setCodigo] = useState('');
  const [convite, setConvite] = useState<Convite | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const hoje = getSaoPauloDateISO();
  const segunda = getSegundaISO(hoje);
  const [inicio, setInicio] = useState(hoje === segunda ? 'esta' : 'proxima');

  const executar = async (mensagem: string, acao: () => Promise<void>) => {
    setErro('');
    setOcupado(true);
    try {
      await acao();
    } catch (e) {
      console.error(mensagem, e);
      setErro(mensagem);
    } finally {
      setOcupado(false);
    }
  };

  const buscar = () =>
    executar('Não foi possível verificar o código. Tente de novo.', async () => {
      const encontrado = await verConvite(limparCodigo(codigo));
      if (encontrado) setConvite(encontrado);
      else setErro('Código não encontrado. Confira com seu mentor.');
    });

  const entrar = () =>
    executar('Não foi possível abrir o plano. Tente de novo.', async () => {
      const planoId = await entrarNoCargo(limparCodigo(codigo), inicio === 'esta');
      const { fetchEditais, setEditalAtivo } = useEditalStore.getState();
      await fetchEditais();
      const plano = useEditalStore.getState().editais.find(e => e.id === planoId);
      if (!plano) throw new Error('O plano foi criado, mas não apareceu na lista.');
      await setEditalAtivo(plano);
      toast.success(convite!.ja_entrou ? `Plano “${plano.nome}” aberto.` : `Plano “${plano.nome}” pronto. Ele é seu: mude o que quiser.`);
      onClose();
    });

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    if (convite) entrar();
    else buscar();
  };

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <h2 className="text-xl font-bold">{convite ? convite.nome : 'Entrar com código do mentor'}</h2>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        {convite ? (
          <>
            <div className="space-y-1">
              {convite.orgao && <p>{convite.orgao}</p>}
              {convite.data_prova && <p>Prova em {formatarData(convite.data_prova)}</p>}
              <p>{contar(convite.materias, 'matéria', 'matérias')}, {contar(convite.semanas, 'semana', 'semanas')} de plano</p>
            </div>
            {convite.ja_entrou ? (
              <p className="text-muted-foreground">Você já entrou neste cargo. Sua cópia continua como você deixou.</p>
            ) : (
              <>
                <Select
                  id="convite-inicio"
                  label="Começar a semana 1"
                  value={inicio}
                  onChange={e => setInicio(e.target.value)}
                  helperText={
                    inicio === 'esta' && hoje !== segunda
                      ? 'As atividades dos dias que já passaram entram na fila como atrasadas.'
                      : undefined
                  }
                  options={[
                    { value: 'esta', label: `Nesta semana (${formatarData(segunda)})` },
                    { value: 'proxima', label: `Na próxima segunda (${formatarData(addDaysISO(segunda, 7))})` },
                  ]}
                />
                <p className="text-muted-foreground">
                  Você recebe uma cópia do plano e pode mudar tudo nela. Seu mentor vai ver seu nome e seu andamento: horas, metas e acertos.
                </p>
              </>
            )}
            {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          </>
        ) : (
          <Input
            id="convite-codigo"
            label="Código"
            placeholder="ABCD-EFGH"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            value={codigo}
            error={erro || undefined}
            onChange={e => {
              setCodigo(e.target.value.toUpperCase());
              setErro('');
            }}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={convite ? () => { setConvite(null); setErro(''); } : onClose}>
          {convite ? 'Voltar' : 'Cancelar'}
        </Button>
        <Button type="submit" loading={ocupado} disabled={limparCodigo(codigo).length !== TAMANHO_CODIGO}>
          {!convite ? 'Continuar' : convite.ja_entrou ? 'Abrir meu plano' : 'Entrar'}
        </Button>
      </Modal.Footer>
    </form>
  );
};

const ConviteModal: React.FC = () => {
  const { isConviteModalOpen, closeConviteModal } = useModalStore();
  return (
    <Modal isOpen={isConviteModalOpen} onClose={closeConviteModal} size="md">
      {isConviteModalOpen && <Conteudo onClose={closeConviteModal} />}
    </Modal>
  );
};

export default ConviteModal;
