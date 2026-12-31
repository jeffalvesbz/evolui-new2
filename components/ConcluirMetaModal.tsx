import React, { useEffect, useMemo, useState } from 'react';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { SessaoAtual, useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore, type DadosConclusao } from '../stores/useMetasStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useUiStore } from '../stores/useUiStore';
import type { Revisao } from '../types';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import { MetaDiaria, MODALIDADE_LABEL, ModalidadeMeta, isMetaDeEstudo, minutosPadrao } from '../utils/metasDiarias';
import { sortTopicosPorNumero } from '../utils/sortTopicos';
import { Escolha } from './estudar/pecas';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';

const segundosDaSessao = (sessao: SessaoAtual) => {
  if (sessao.mode === 'cronometro') return sessao.elapsedSeconds;
  return sessao.workSecondsAccumulated + (sessao.pomodoroStage === 'work' ? sessao.elapsedSeconds : 0);
};

const inteiro = (valor: string) => (/^\d+$/.test(valor.trim()) ? Number(valor) : NaN);

const REVER = [['', 'Só nas próximas datas'], ['1', 'Amanhã'], ['3', 'Em 3 dias'], ['7', 'Em 7 dias']] as const;

/** Sem `meta`, registra um estudo que não estava na fila. Com `revisao`, conclui uma que não tem atividade no plano. */
export const FormularioDeConclusao: React.FC<{ meta?: MetaDiaria; revisao?: Revisao; onClose: () => void }> = ({ meta, revisao, onClose }) => {
  const { concluirMeta, registrarEstudo, marcarRevisao, ocupado: planoOcupado } = useMetasStore();
  const [salvando, setSalvando] = useState(false);
  const [rever, setRever] = useState<(typeof REVER)[number][0]>('');
  const ocupado = planoOcupado || salvando;
  const abrirOutroDia = useEstudosStore(state => state.abrirModalEstudoManual);
  const [modalidade, setModalidade] = useState<ModalidadeMeta>(meta?.modalidade ?? (revisao ? 'revisao' : 'teoria'));
  const minutosDaMeta = meta?.minutos ?? minutosPadrao(modalidade);
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const [minutos, setMinutos] = useState(() => {
    const sessao = useEstudosStore.getState().sessaoAtual;
    return String(meta && sessao?.metaId === meta.id ? Math.max(1, Math.round(segundosDaSessao(sessao) / 60)) : minutosDaMeta);
  });
  // Em meta de questões o resultado é o que importa: começa vazio para não passar em branco
  const deQuestoes = modalidade === 'questao';
  const [certas, setCertas] = useState('');
  const [erradas, setErradas] = useState('');
  const [decisao, setDecisao] = useState<DadosConclusao['decisao'] | null>(null);
  const [minutosExtra, setMinutosExtra] = useState(String(minutosDaMeta));
  const [disciplinaId, setDisciplinaId] = useState(meta?.disciplina_id ?? '');
  const [topicoId, setTopicoId] = useState('');
  const [erro, setErro] = useState('');

  const topicos = useMemo(() => {
    const disciplina = disciplinas.find(d => d.id === disciplinaId);
    return sortTopicosPorNumero(disciplina?.topicos ?? []) as Array<{ id: string; titulo: string }>;
  }, [disciplinas, disciplinaId]);
  const estudo = isMetaDeEstudo(modalidade);

  const reverDepois = async (idDoAssunto: string, idDaMateria: string, conteudo: string) => {
    if (rever) await marcarRevisao({ topicoId: idDoAssunto, disciplinaId: idDaMateria, conteudo, data: addDaysISO(getSaoPauloDateISO(), Number(rever)) });
  };

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    const tempo = inteiro(minutos);
    const nCertas = inteiro(certas || '0');
    const nErradas = inteiro(erradas || '0');
    const extra = inteiro(minutosExtra);
    if (!(tempo >= 1 && tempo <= 1440)) return setErro('Informe o tempo entre 1 e 1440 minutos.');
    if (deQuestoes && !certas.trim() && !erradas.trim()) return setErro('Informe quantas questões você acertou e errou.');
    if (Number.isNaN(nCertas) || Number.isNaN(nErradas)) return setErro('Informe as questões em números inteiros.');
    if (!meta?.topico_id && !revisao && !topicoId) return setErro('Escolha o assunto do edital.');
    if (estudo && !decisao) return setErro('Diga como ficou o assunto.');
    if (decisao === 'mais_tempo' && !(extra >= 1 && extra <= 1440)) {
      return setErro('Informe o tempo a mais entre 1 e 1440 minutos.');
    }
    setErro('');
    const dados: DadosConclusao = {
      minutos: tempo,
      questoesCertas: nCertas,
      questoesErradas: nErradas,
      decisao: estudo ? decisao ?? undefined : undefined,
      minutosExtra: decisao === 'mais_tempo' ? extra : undefined,
    };
    const topico = { disciplinaId, topicoId };
    if (revisao && !meta) {
      setSalvando(true);
      try {
        const sessao = await useEstudosStore.getState().addSessao({
          topico_id: revisao.topico_id, tempo_estudado: tempo * 60, data_estudo: getSaoPauloDateISO(),
          ...(nCertas + nErradas > 0 ? { questoes_certas: nCertas, questoes_erradas: nErradas } : {}),
        });
        try {
          await useRevisoesStore.getState().updateRevisao(revisao.id, { status: 'concluida', data_conclusao: new Date().toISOString() });
        } catch (error) {
          await useEstudosStore.getState().removeSessao(sessao.id);
          throw error;
        }
        await reverDepois(revisao.topico_id, revisao.disciplinaId, revisao.conteudo);
        onClose();
      } catch {
        // As stores já avisaram
      } finally {
        setSalvando(false);
      }
      return;
    }
    const ok = meta
      ? await concluirMeta(meta.id, meta.topico_id ? dados : { ...dados, topico })
      : await registrarEstudo({ ...dados, modalidade, topico });
    if (!ok) return;
    if (meta?.topico_id) await reverDepois(meta.topico_id, meta.disciplina_id ?? '', meta.titulo);
    onClose();
  };

  const opcao = (valor: NonNullable<DadosConclusao['decisao']>, titulo: string, descricao: string) => (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
        decisao === valor ? 'border-primary bg-accent' : 'border-border hover:border-primary'
      }`}
    >
      <input
        type="radio"
        name="decisao"
        className="mt-1 accent-primary"
        checked={decisao === valor}
        onChange={() => { setDecisao(valor); setErro(''); }}
      />
      <span>
        <span className="block font-semibold text-foreground">{titulo}</span>
        <span className="block text-sm text-muted-foreground">{descricao}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <Modal.Header onClose={onClose}>
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-bold">{meta?.titulo ?? revisao?.conteudo ?? 'O que você estudou?'}</h2>
          {meta && (
            <p className="text-muted-foreground">
              {[meta.disciplina_nome, MODALIDADE_LABEL[meta.modalidade].toLowerCase()].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </Modal.Header>
      <Modal.Body className="space-y-5">
        {!meta?.topico_id && !revisao && (
          <div className="space-y-3">
            {meta && <p className="text-sm text-muted-foreground">
              Esta atividade não corresponde a um assunto do edital. Escolha em qual registrar o estudo.
            </p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                id="meta-disciplina"
                label="Matéria"
                placeholder="Selecione"
                value={disciplinaId}
                onChange={e => { setDisciplinaId(e.target.value); setTopicoId(''); }}
                options={disciplinas.map(d => ({ value: d.id, label: d.nome }))}
              />
              <Select
                id="meta-topico"
                label="Assunto"
                placeholder="Selecione"
                value={topicoId}
                disabled={!disciplinaId}
                onChange={e => setTopicoId(e.target.value)}
                options={topicos.map(t => ({ value: t.id, label: t.titulo }))}
              />
            </div>
          </div>
        )}

        {!meta && !revisao && (
          <Select
            id="meta-tipo"
            label="Tipo"
            value={modalidade}
            onChange={e => {
              const nova = e.target.value as ModalidadeMeta;
              setModalidade(nova);
              setMinutos(String(minutosPadrao(nova)));
            }}
            options={Object.entries(MODALIDADE_LABEL).map(([value, label]) => ({ value, label }))}
          />
        )}

        <div className="grid grid-cols-3 items-end gap-3">
          <Input id="meta-minutos" label="Tempo (min)" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
          <Input id="meta-certas" label="Acertos" type="number" min={0} inputMode="numeric" value={certas} onChange={e => setCertas(e.target.value)} />
          <Input id="meta-erradas" label="Erros" type="number" min={0} inputMode="numeric" value={erradas} onChange={e => setErradas(e.target.value)} />
        </div>

        {estudo && (
          <fieldset className="space-y-2">
            <legend className="mb-2 font-medium text-foreground">Como ficou este assunto?</legend>
            {opcao('terminei', 'Terminei o assunto', 'Exercícios e revisões dele entram nos próximos dias.')}
            {meta
              ? opcao('mais_tempo', 'Quero mais tempo', 'Volta para a fila no próximo espaço livre.')
              : opcao('continua', 'Ainda não terminei', 'Só registra o que você estudou hoje.')}
            {decisao === 'mais_tempo' && (
              <Input id="meta-extra" label="Quanto tempo a mais (min)" type="number" min={1} max={1440} inputMode="numeric" value={minutosExtra} onChange={e => setMinutosExtra(e.target.value)} />
            )}
          </fieldset>
        )}

        {(revisao || (meta?.modalidade === 'revisao' && meta.topico_id)) && (
          <div>
            <p className="mb-2 font-medium text-foreground">Ver este assunto de novo</p>
            <Escolha rotulo="Ver este assunto de novo" opcoes={REVER} valor={rever} onChange={setRever} />
          </div>
        )}

        {!meta && !revisao && (
          <button type="button" className="link min-h-11 text-left" onClick={() => { onClose(); abrirOutroDia(); }}>
            Foi em outro dia
          </button>
        )}

        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" loading={ocupado}>{meta || revisao ? 'Concluir' : 'Registrar'}</Button>
      </Modal.Footer>
    </form>
  );
};

/** Montado no App porque o cronômetro pode ser encerrado em qualquer tela. */
const ConcluirMetaModal: React.FC = () => {
  const { metaEmConclusaoId, closeMetaModal, openSaveModal, isEstudoAvulsoOpen, closeEstudoAvulso } = useUiStore();
  const { metas, loading } = useMetasStore();
  const meta = metas.find(m => m.id === metaEmConclusaoId && m.status === 'pendente');
  const naoEncontrada = !!metaEmConclusaoId && !meta && !loading;

  // Sem a meta em memória (ex.: outro edital ativo), o tempo do cronômetro ainda pode ser salvo
  useEffect(() => {
    if (!naoEncontrada) return;
    const doCronometro = useEstudosStore.getState().sessaoAtual?.metaId === metaEmConclusaoId;
    closeMetaModal();
    if (doCronometro) openSaveModal();
  }, [naoEncontrada, metaEmConclusaoId, closeMetaModal, openSaveModal]);

  return (
    <>
      <Modal isOpen={!!meta} onClose={closeMetaModal} size="md">
        {meta && <FormularioDeConclusao key={meta.id} meta={meta} onClose={closeMetaModal} />}
      </Modal>
      <Modal isOpen={isEstudoAvulsoOpen} onClose={closeEstudoAvulso} size="md">
        {isEstudoAvulsoOpen && <FormularioDeConclusao onClose={closeEstudoAvulso} />}
      </Modal>
    </>
  );
};

export default ConcluirMetaModal;
