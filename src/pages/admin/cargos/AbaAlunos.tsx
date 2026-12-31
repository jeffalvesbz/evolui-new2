import React, { useCallback, useEffect, useState } from 'react';
import { Trash2Icon } from '../../../../components/icons';
import { toast } from '../../../../components/Sonner';
import { BaseModal, ModalBody, ModalFooter, ModalHeader } from '../../../../components/ui/BaseModal';
import { Button } from '../../../../components/ui/Button';
import { Textarea } from '../../../../components/ui/Textarea';
import type { Cargo, MudancasCargo } from '../../../../services/cargosService';
import {
  enviarRecado, excluirRecado, listarAlunos, listarRecados, type AlunoCargo, type RecadoEnviado,
} from '../../../../services/convitesService';
import { mesmoPlano, type PlanoEnviado } from '../../../../utils/atualizacaoPlano';
import { formatarCodigo, gerarCodigo } from '../../../../utils/convite';
import { getSaoPauloDateISO } from '../../../../utils/dateUtils';
import { formatarMinutos } from '../../../../utils/planoCargo';
import BotaoIcone from './BotaoIcone';

interface AbaAlunosProps {
  cargo: Cargo;
  /** Falso enquanto houver mudança não gravada no banco */
  salvo: boolean;
  onMudar: (mudancas: MudancasCargo) => void;
}

const formatarData = (iso: string) => iso.split('-').reverse().join('/');
const dataDe = (instante: string) => formatarData(getSaoPauloDateISO(new Date(instante)));

const Convite: React.FC<{ cargo: Cargo; onMudar: (codigo: string | null) => void }> = ({ cargo, onMudar }) => {
  const codigo = cargo.codigo_convite;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(formatarCodigo(codigo!));
      toast.success('Código copiado.');
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie.');
    }
  };
  const trocar = () => {
    if (window.confirm('Trocar o código? O atual para de funcionar. Quem já entrou não é afetado.')) onMudar(gerarCodigo());
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Código de convite</h2>
      {codigo ? (
        <>
          <p className="mt-3 select-all font-display text-3xl font-bold tabular-nums tracking-wide">{formatarCodigo(codigo)}</p>
          <p className="mt-2 max-w-prose text-muted-foreground">
            O aluno entra no Eleva, toca em Novo edital, depois em Entrar com código do mentor.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={copiar}>Copiar código</Button>
            <Button size="sm" variant="outline" onClick={trocar}>Trocar</Button>
            <Button size="sm" variant="ghost" onClick={() => onMudar(null)}>Desligar convite</Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-prose text-muted-foreground">
            {cargo.plano.materias.length
              ? 'Gere um código e mande para seus alunos. Cada um recebe uma cópia do plano e pode mudar o que quiser nela.'
              : 'Adicione as matérias do plano antes de convidar alunos.'}
          </p>
          <Button size="sm" className="mt-4" disabled={!cargo.plano.materias.length} onClick={() => onMudar(gerarCodigo())}>
            Gerar código
          </Button>
        </>
      )}
    </section>
  );
};

const Envio: React.FC<AbaAlunosProps> = ({ cargo, salvo, onMudar }) => {
  const enviado: PlanoEnviado = { ...cargo.plano, dataProva: cargo.data_prova };
  const emDia = !!cargo.plano_publicado && mesmoPlano(cargo.plano_publicado, enviado);

  const enviar = () => {
    if (!window.confirm('Enviar o plano como está agora? Cada aluno recebe um aviso e decide quando atualizar.')) return;
    onMudar({ plano_publicado: enviado, versao: (cargo.versao ?? 0) + 1, publicado_em: new Date().toISOString() });
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Atualização do plano</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">
        {emDia
          ? `Tudo enviado em ${dataDe(cargo.publicado_em!)}. Cada aluno decide quando atualizar.`
          : cargo.publicado_em
            ? `Você mudou o plano depois do último envio, em ${dataDe(cargo.publicado_em)}. Quem entrar agora também recebe a versão enviada.`
            : 'Suas mudanças só chegam a quem já entrou quando você envia.'}
        {' '}Os cadernos não precisam de envio.
      </p>
      {!emDia && (
        <Button size="sm" className="mt-4" disabled={!salvo || !cargo.plano.materias.length} onClick={enviar}>Enviar atualização</Button>
      )}
    </section>
  );
};

const RecadoModal: React.FC<{ aluno: AlunoCargo | null; onClose: () => void; onEnviar: (texto: string) => Promise<void> }> = ({
  aluno, onClose, onEnviar,
}) => {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <BaseModal isOpen onClose={onClose} size="md">
      <ModalHeader onClose={onClose}>
        <h2 className="break-words text-xl font-bold">Recado para {aluno ? aluno.nome : 'todos os alunos'}</h2>
      </ModalHeader>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={async e => {
          e.preventDefault();
          setEnviando(true);
          try {
            await onEnviar(texto.trim());
            onClose();
          } catch (erro) {
            console.error('Erro ao enviar recado:', erro);
            toast.error('Não foi possível enviar o recado.');
            setEnviando(false);
          }
        }}
      >
        <ModalBody>
          <Textarea id="recado" label="Mensagem" helperText="Aparece na tela inicial do aluno até ele marcar como lido." rows={5}
            maxLength={2000} value={texto} onChange={e => setTexto(e.target.value)} />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={enviando} disabled={!texto.trim()}>Enviar</Button>
        </ModalFooter>
      </form>
    </BaseModal>
  );
};

const Dado: React.FC<{ nome: string; alerta?: boolean; children: React.ReactNode }> = ({ nome, alerta, children }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{nome}</dt>
    <dd className={`font-medium tabular-nums ${alerta ? 'text-destructive' : ''}`}>{children}</dd>
  </div>
);

const Aluno: React.FC<{ aluno: AlunoCargo; versao: number; onRecado: () => void }> = ({ aluno, versao, onRecado }) => (
  <li className="py-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="break-words font-semibold">{aluno.nome}</h3>
        <p className="text-sm text-muted-foreground">
          {[
            `Entrou em ${dataDe(aluno.entrou_em)}`,
            aluno.pausado_desde && `plano pausado desde ${formatarData(aluno.pausado_desde)}`,
            aluno.versao_recebida < versao && 'ainda não atualizou o plano',
          ].filter(Boolean).join(' · ')}
        </p>
      </div>
      <Button size="sm" variant="outline" onClick={onRecado} aria-label={`Mandar recado para ${aluno.nome}`}>Recado</Button>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
      <Dado nome="Último estudo">{aluno.ultimo_estudo ? formatarData(aluno.ultimo_estudo) : 'Nenhum'}</Dado>
      <Dado nome="Nesta semana">{formatarMinutos(aluno.minutos_semana)}</Dado>
      <Dado nome="Metas feitas">{aluno.metas_concluidas}</Dado>
      <Dado nome="Metas atrasadas" alerta={aluno.metas_atrasadas > 0}>{aluno.metas_atrasadas}</Dado>
      <Dado nome="Acertos">
        {aluno.questoes ? `${Math.round((aluno.acertos / aluno.questoes) * 100)}% de ${aluno.questoes}` : 'Sem questões'}
      </Dado>
    </dl>
  </li>
);

const AbaAlunos: React.FC<AbaAlunosProps> = props => {
  const { cargo, onMudar } = props;
  const [alunos, setAlunos] = useState<AlunoCargo[] | null>(null);
  const [recados, setRecados] = useState<RecadoEnviado[]>([]);
  const [erro, setErro] = useState(false);
  /** undefined = fechado, null = todos */
  const [destino, setDestino] = useState<AlunoCargo | null | undefined>(undefined);

  const carregar = useCallback(async () => {
    setErro(false);
    try {
      const [listaAlunos, listaRecados] = await Promise.all([listarAlunos(cargo.id), listarRecados(cargo.id)]);
      setAlunos(listaAlunos);
      setRecados(listaRecados);
    } catch (e) {
      console.error('Erro ao listar alunos:', e);
      setErro(true);
    }
  }, [cargo.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const apagar = async (recado: RecadoEnviado) => {
    if (!window.confirm('Apagar este recado? Ele some também para os alunos.')) return;
    try {
      await excluirRecado(recado.id);
      setRecados(lista => lista.filter(r => r.id !== recado.id));
    } catch (e) {
      console.error('Erro ao apagar recado:', e);
      toast.error('Não foi possível apagar o recado.');
    }
  };

  const nomeDe = (id: string | null) => (id ? alunos?.find(a => a.id === id)?.nome ?? 'Aluno' : 'Todos');

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Convite cargo={cargo} onMudar={codigo_convite => onMudar({ codigo_convite })} />
        <Envio {...props} />
      </div>

      {erro ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
          <p>Não foi possível carregar os alunos.</p>
          <Button size="sm" variant="outline" onClick={carregar}>Tentar de novo</Button>
        </div>
      ) : alunos && (
        <>
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Alunos{alunos.length ? ` (${alunos.length})` : ''}</h2>
              {alunos.length > 0 && <Button size="sm" onClick={() => setDestino(null)}>Recado para todos</Button>}
            </div>
            <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card px-5">
              {alunos.length === 0 && <li className="py-4 text-muted-foreground">Ninguém entrou ainda.</li>}
              {alunos.map(a => <Aluno key={a.id} aluno={a} versao={cargo.versao ?? 0} onRecado={() => setDestino(a)} />)}
            </ul>
          </section>

          {recados.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Recados enviados</h2>
              <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card px-5">
                {recados.map(r => (
                  <li key={r.id} className="flex items-start gap-3 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-line break-words">{r.texto}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{nomeDe(r.aluno_id)} · {dataDe(r.created_at)}</p>
                    </div>
                    <BotaoIcone icon={Trash2Icon} label="Apagar recado" perigo onClick={() => apagar(r)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {destino !== undefined && (
        <RecadoModal
          aluno={destino}
          onClose={() => setDestino(undefined)}
          onEnviar={async texto => {
            const novo = await enviarRecado(cargo.id, destino?.id ?? null, texto);
            setRecados(lista => [novo, ...lista]);
            toast.success('Recado enviado.');
          }}
        />
      )}
    </div>
  );
};

export default AbaAlunos;
