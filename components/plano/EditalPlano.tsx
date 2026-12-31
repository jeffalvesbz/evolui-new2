import React, { useMemo, useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import type { Disciplina, EtapaEstudo, Topico } from '../../types';
import { ETAPAS, alternarEtapa, etapasLigadas } from '../../utils/motorCiclo';
import { lerLista } from '../../utils/planoCargo';
import { sortTopicosPorNumero } from '../../utils/sortTopicos';
import { ChevronDownIcon } from '../icons';
import { toast } from '../Sonner';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Skeleton } from '../ui/Skeleton';
import ModalSimples, { BotaoConfirmar } from './ModalSimples';

const ETAPA_LABEL: Record<EtapaEstudo, string> = { teoria: 'Estudar', questao: 'Questões', revisao: 'Revisar' };

const Etapas: React.FC<{ ligadas: EtapaEstudo[]; onMudar: (etapa: EtapaEstudo) => void; ajuda: string; disabled?: boolean }> = ({ ligadas, onMudar, ajuda, disabled }) => (
  <fieldset disabled={disabled}>
    <legend className="text-base font-medium">O que entra no plano</legend>
    <div className="mt-2 flex flex-wrap gap-2">
      {ETAPAS.map(etapa => {
        const ligada = ligadas.includes(etapa);
        return (
          <button key={etapa} type="button" aria-pressed={ligada} onClick={() => onMudar(etapa)}
            className={`min-h-11 rounded-full border-2 px-4 text-base font-semibold disabled:opacity-50 ${ligada ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`}>
            {ETAPA_LABEL[etapa]}
          </button>
        );
      })}
    </div>
    <p className="mt-2 text-base text-muted-foreground">{ajuda}</p>
  </fieldset>
);

const recarregarFila = () => {
  const { studyPlanId, carregar } = useMetasStore.getState();
  return studyPlanId ? carregar(studyPlanId) : undefined;
};

const MateriaModal: React.FC<{ materia: Disciplina | null; onClose: () => void }> = ({ materia, onClose }) => {
  const { addDisciplina, addTopico, removeDisciplina } = useDisciplinasStore();
  const { motorAtivo, alterarMateria, ocupado } = useMetasStore();
  const [nome, setNome] = useState(materia?.nome ?? '');
  const [anotacoes, setAnotacoes] = useState(materia?.anotacoes ?? '');
  const [lista, setLista] = useState('');
  const [salvando, setSalvando] = useState(false);
  const ligadas = materia ? etapasLigadas(materia) : ETAPAS;

  const salvar = async () => {
    if (!nome.trim()) return;
    setSalvando(true);
    let faltam = lerLista(lista, materia?.topicos.map(t => ({ nome: t.titulo })));
    try {
      if (materia && (nome.trim() !== materia.nome || anotacoes !== (materia.anotacoes ?? ''))) {
        await useDisciplinasStore.getState().updateDisciplina(materia.id, { nome: nome.trim(), anotacoes });
      }
      const alvo = materia ?? (await addDisciplina({ nome: nome.trim(), anotacoes, topicos: [] }));
      // Um por vez, para guardar a ordem da lista
      for (const titulo of [...faltam]) {
        await addTopico(alvo.id, { titulo, concluido: false, nivelDificuldade: 'desconhecido', ultimaRevisao: null, proximaRevisao: null });
        faltam = faltam.slice(1);
      }
      await recarregarFila();
      toast.success(materia ? 'Matéria salva.' : 'Matéria adicionada.');
      onClose();
    } catch (error) {
      console.error('Falha ao salvar a matéria:', error);
      // O que já entrou sai da caixa: salvar de novo só completa
      setLista(faltam.join('\n'));
      if (!materia && useDisciplinasStore.getState().disciplinas.some(d => d.nome === nome.trim())) onClose();
    } finally {
      setSalvando(false);
    }
  };
  const excluir = async () => {
    setSalvando(true);
    try {
      await removeDisciplina(materia!.id);
      await recarregarFila();
      onClose();
    } catch {
      setSalvando(false);
    }
  };
  const campo = 'mt-1 w-full rounded-lg border border-border bg-input px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
  return (
    <ModalSimples titulo={materia ? materia.nome : 'Nova matéria'} onClose={onClose} onEnviar={salvar} enviar="Salvar" desativado={!nome.trim()} ocupado={salvando || ocupado}
      extra={materia && <BotaoConfirmar texto="Excluir matéria" confirmar="Excluir com os assuntos e estudos?" disabled={salvando} onConfirmar={excluir} />}>
      <Input id="materia-nome" label="Nome" value={nome} onChange={e => setNome(e.target.value)} />
      {materia && motorAtivo && (
        <Etapas ligadas={ligadas} disabled={ocupado} onMudar={etapa => alterarMateria(materia.id, alternarEtapa(ligadas, etapa))}
          ajuda={ligadas.length ? 'Vale na hora, para todos os assuntos da matéria.' : 'Fora do plano. Nada desta matéria entra na sua fila.'} />
      )}
      <label className="block text-base font-medium">
        {materia ? 'Novos assuntos, um por linha' : 'Assuntos, um por linha'}
        <textarea rows={materia ? 3 : 6} value={lista} onChange={e => setLista(e.target.value)} className={`${campo} font-normal`} />
      </label>
      {materia && (
        <label className="block text-base font-medium">
          Anotações
          <textarea rows={2} value={anotacoes} onChange={e => setAnotacoes(e.target.value)} className={`${campo} font-normal`} />
        </label>
      )}
    </ModalSimples>
  );
};

const AssuntoModal: React.FC<{ materia: Disciplina; assunto: Topico; onClose: () => void }> = ({ materia, assunto, onClose }) => {
  const { motorAtivo, alterarAssunto, ocupado } = useMetasStore();
  const removeTopico = useDisciplinasStore(state => state.removeTopico);
  const abrirRevisoes = useModalStore(state => state.openAgendarRevisoesModal);
  const [titulo, setTitulo] = useState(assunto.titulo);
  const [excluindo, setExcluindo] = useState(false);
  const daMateria = etapasLigadas(materia);
  const ligadas = etapasLigadas(materia, assunto);

  const salvar = async () => {
    if (titulo.trim() === assunto.titulo || (await alterarAssunto(materia.id, assunto.id, { titulo: titulo.trim() }))) onClose();
  };
  const excluir = async () => {
    setExcluindo(true);
    try {
      await removeTopico(materia.id, assunto.id);
      await recarregarFila();
      onClose();
    } catch {
      setExcluindo(false);
    }
  };
  return (
    <ModalSimples titulo={assunto.titulo} onClose={onClose} onEnviar={salvar} enviar="Salvar" desativado={!titulo.trim()} ocupado={ocupado || excluindo}
      extra={<BotaoConfirmar texto="Excluir assunto" confirmar="Excluir com os estudos dele?" disabled={excluindo} onConfirmar={excluir} />}>
      <p className="text-muted-foreground">{materia.nome}</p>
      <Input id="assunto-nome" label="Nome" value={titulo} onChange={e => setTitulo(e.target.value)} />
      {motorAtivo && (
        <Etapas ligadas={ligadas} disabled={ocupado || daMateria.length === 0} onMudar={etapa => alterarAssunto(materia.id, assunto.id, alternarEtapa(ligadas, etapa, daMateria))}
          ajuda={daMateria.length === 0 ? 'A matéria inteira está fora do plano.' : ligadas.length ? 'Vale na hora, só para este assunto.' : 'Fora do plano.'} />
      )}
      {assunto.concluido && (
        <button type="button" className="link min-h-11" onClick={() => { onClose(); abrirRevisoes({ disciplinaId: materia.id, disciplinaNome: materia.nome, topicoId: assunto.id, topicoNome: assunto.titulo }); }}>
          Agendar revisões
        </button>
      )}
    </ModalSimples>
  );
};

/** Matérias e assuntos do edital, com o que já foi estudado. */
const EditalPlano: React.FC = () => {
  const { disciplinas, loading } = useDisciplinasStore();
  const { marcarEstudados, reverAssuntos, ocupado } = useMetasStore();
  const [aberta, setAberta] = useState<string | null>(null);
  const [materiaId, setMateriaId] = useState<string | 'nova' | null>(null);
  const [assuntoId, setAssuntoId] = useState<string | null>(null);
  const materias = useMemo(
    () => disciplinas.filter(d => !d.is_deck_only).map(d => ({ ...d, topicos: sortTopicosPorNumero(d.topicos) as Topico[] })),
    [disciplinas]
  );
  const materia = materias.find(m => m.id === materiaId) ?? null;
  const donaDoAssunto = materias.find(m => m.topicos.some(t => t.id === assuntoId));
  const assunto = donaDoAssunto?.topicos.find(t => t.id === assuntoId);

  if (loading && materias.length === 0) return <Skeleton className="mt-9 h-64 w-full" />;
  return (
    <div data-tutorial="edital-content" className="mt-9">
      {materias.length === 0 ? (
        <p className="max-w-prose">Coloque as matérias do seu edital. Você pode colar os assuntos de uma vez, um por linha.</p>
      ) : (
        <ul className="border-t-2 border-foreground">
          {materias.map(m => {
            const feitos = m.topicos.filter(t => t.concluido).length;
            const expandida = aberta === m.id;
            const fora = etapasLigadas(m).length === 0;
            return (
              <li key={m.id} className="border-b border-border">
                <button type="button" aria-expanded={expandida} onClick={() => setAberta(expandida ? null : m.id)} className="flex min-h-[56px] w-full items-center gap-4 py-2 text-left">
                  <span className={`min-w-0 flex-1 break-words text-[19px] font-semibold ${fora ? 'text-muted-foreground' : ''}`}>{m.nome}</span>
                  <span className="shrink-0 text-base text-muted-foreground">
                    {fora ? 'fora do plano' : m.topicos.length ? `${feitos} de ${m.topicos.length}` : 'sem assuntos'}
                    {!fora && m.topicos.length > 0 && <span className="hidden sm:inline"> assuntos</span>}
                  </span>
                  <ChevronDownIcon className={`h-5 w-5 shrink-0 transition-transform ${expandida ? 'rotate-180' : ''}`} />
                </button>
                {expandida && (
                  <div className="pb-4">
                    <ul>
                      {m.topicos.map(t => (
                        <li key={t.id} className="flex items-start gap-1">
                          <button type="button" aria-pressed={t.concluido} aria-label={`${t.titulo}, já estudei`} disabled={ocupado}
                            onClick={() => (t.concluido ? reverAssuntos([t.id], false) : marcarEstudados([t.id]))} className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center">
                            <span className={`h-[18px] w-[18px] rounded-full border-2 ${t.concluido ? 'border-primary bg-primary' : 'border-marca'}`} />
                          </button>
                          <button type="button" onClick={() => setAssuntoId(t.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-4 text-left hover:underline">
                            <span className="min-w-0 flex-1 break-words py-1.5">{t.titulo}</span>
                            <span className="shrink-0 text-base text-muted-foreground">
                              {!fora && etapasLigadas(m, t).length === 0 ? 'fora do plano' : t.concluido ? 'estudado' : ''}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="link min-h-11" onClick={() => setMateriaId(m.id)}>Ajustar matéria</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Button className="mt-6" variant={materias.length ? 'outline' : 'primary'} onClick={() => setMateriaId('nova')} data-tutorial="adicionar-disciplina-button">Adicionar matéria</Button>

      <Modal isOpen={materiaId === 'nova' || !!materia} onClose={() => setMateriaId(null)} size="md">
        {(materiaId === 'nova' || materia) && <MateriaModal key={materiaId} materia={materia} onClose={() => setMateriaId(null)} />}
      </Modal>
      <Modal isOpen={!!assunto} onClose={() => setAssuntoId(null)} size="md">
        {assunto && donaDoAssunto && <AssuntoModal key={assunto.id} materia={donaDoAssunto} assunto={assunto} onClose={() => setAssuntoId(null)} />}
      </Modal>
    </div>
  );
};

export default EditalPlano;
