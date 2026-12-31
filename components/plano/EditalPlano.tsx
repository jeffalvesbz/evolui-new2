import React, { useMemo, useState } from 'react';
import { cn } from '../../lib/utils';
import { useMetasDoPlano } from '../../hooks/useMetasDoPlano';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useRevisoesStore } from '../../stores/useRevisoesStore';
import type { Disciplina, Topico } from '../../types';
import { REPOSICAO_PADRAO, etapasLigadas, ordenarAssuntos } from '../../utils/motorCiclo';
import { calcularEtapas, porcentagem, type Contagem, type EtapasAssunto } from '../../utils/progressoEtapas';
import { Barra } from '../estudar/graficos';
import { ACERTO_BAIXO, Escolha, TH, TopoDaTela, horas, plural } from '../estudar/pecas';
import { ChevronDownIcon } from '../icons';
import { Card } from '../shadcn/card';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { AssuntoModal, ImportarModal, MateriaModal } from './MateriaModal';
import { BotaoConfirmar } from './ModalSimples';

const FILTROS = [['todos', 'Todos'], ['estudar', 'A estudar'], ['estudados', 'Estudados']] as const;
type Filtro = (typeof FILTROS)[number][0];
const CELULA = 'border-b border-border pr-3 last:pr-0';

/** Uma bolinha por vez prevista, cheia quando foi feita. */
const Bolinhas: React.FC<{ contagem: Contagem; previstas: number; cor: string }> = ({ contagem: { feitos, total }, previstas, cor }) => {
  const quantas = Math.max(total, previstas);
  if (quantas === 0) return <>–</>;
  if (quantas > 6) return <>{feitos} de {quantas}</>;
  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">{feitos} de {quantas}</span>
      {Array.from({ length: quantas }, (_, i) => <span key={i} aria-hidden="true" className={cn('h-3 w-3 rounded-full border-2', cor, i >= feitos && '!bg-transparent')} />)}
    </span>
  );
};

const LinhaAssunto: React.FC<{ materia: Disciplina; assunto: Topico; etapas?: EtapasAssunto; minutos: number; onAbrir: () => void }> = ({ materia, assunto, etapas, minutos, onAbrir }) => {
  const { marcarEstudados, reverAssuntos, ocupado, motorAtivo, reposicao } = useMetasStore();
  const ligadas = etapasLigadas(materia, assunto);
  const fora = ligadas.length === 0;
  const dias = motorAtivo ? reposicao : { questoes: [], revisoes: REPOSICAO_PADRAO.revisoes };
  const acertos = etapas?.questoes ? porcentagem(etapas.certas, etapas.questoes) : null;
  const teoria = assunto.concluido ? 'estudado' : fora ? 'fora do plano' : minutos ? `${horas(minutos)} até agora` : 'a estudar';
  const questoes = etapas && (ligadas.includes('questao') || etapas.metasQuestoes.total > 0)
    ? <Bolinhas contagem={etapas.metasQuestoes} previstas={ligadas.includes('questao') ? dias.questoes.length : 0} cor="border-questoes bg-questoes" /> : '–';
  const revisoes = etapas && (ligadas.includes('revisao') || etapas.revisoes.total > 0)
    ? <Bolinhas contagem={etapas.revisoes} previstas={ligadas.includes('revisao') ? dias.revisoes.length : 0} cor="border-revisao bg-revisao" /> : '–';
  const nota = acertos === null ? null : <span className={cn('font-bold', acertos < ACERTO_BAIXO && 'text-destructive')}>{acertos}%</span>;
  return (
    <tr>
      <td className={CELULA}>
        <span className="flex items-center gap-1">
          <button type="button" aria-pressed={assunto.concluido} aria-label={`${assunto.titulo}, já estudei`} disabled={ocupado}
            onClick={() => (assunto.concluido ? reverAssuntos([assunto.id], false) : marcarEstudados([assunto.id]))} className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center self-start">
            <span className={cn('h-[18px] w-[18px] rounded-full border-2', assunto.concluido ? 'border-primary bg-primary' : 'border-primary')} />
          </button>
          <span className="min-w-0 flex-1 py-2">
            <button type="button" onClick={onAbrir} className={cn('block min-h-7 w-full break-words text-left font-semibold hover:underline', fora && 'text-muted-foreground')}>{assunto.titulo}</button>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted-foreground md:hidden">
              <span>{teoria}</span>
              {!fora && <><span className="inline-flex items-center gap-1.5">questões {questoes}</span><span className="inline-flex items-center gap-1.5">revisões {revisoes}</span></>}
              {nota && <span className="text-foreground">{nota}</span>}
            </span>
          </span>
        </span>
      </td>
      <td className={cn(CELULA, 'max-md:hidden', assunto.concluido ? 'text-teoria' : 'text-muted-foreground')}>{teoria}</td>
      <td className={cn(CELULA, 'max-md:hidden')}>{questoes}</td>
      <td className={cn(CELULA, 'max-md:hidden')}>{revisoes}</td>
      <td className={cn(CELULA, 'text-right max-md:hidden')}>{nota ?? <span className="text-muted-foreground">sem dados</span>}</td>
    </tr>
  );
};

/** As matérias e os assuntos da prova: cada assunto com o que já foi feito em cada etapa. */
const EditalPlano: React.FC = () => {
  const { disciplinas, loading } = useDisciplinasStore();
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const sessoes = useEstudosStore(state => state.sessoes);
  const revisoes = useRevisoesStore(state => state.revisoes);
  const { metas } = useMetasDoPlano(editalId);
  const { marcarEstudados, ocupado } = useMetasStore();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  /** undefined: ninguém mexeu ainda, abre a primeira que tem o que estudar. */
  const [aberta, setAberta] = useState<string | null | undefined>(undefined);
  const [janela, setJanela] = useState<'nova' | 'importar' | null>(null);
  const [materiaId, setMateriaId] = useState<string | null>(null);
  const [assuntoId, setAssuntoId] = useState<string | null>(null);

  const materias = useMemo(() => disciplinas.filter(d => !d.is_deck_only).map(d => ({ ...d, topicos: ordenarAssuntos(d.topicos) })), [disciplinas]);
  const porAssunto = useMemo(
    () => new Map(calcularEtapas({ disciplinas, sessoes, revisoes, metas }).disciplinas.flatMap(d => d.assuntos.map(a => [a.id, a] as const))),
    [disciplinas, sessoes, revisoes, metas]
  );
  const minutos = useMemo(() => {
    const total = new Map<string, number>();
    for (const s of sessoes) total.set(s.topico_id, (total.get(s.topico_id) ?? 0) + (s.tempo_estudado ?? 0) / 60);
    return total;
  }, [sessoes]);

  const materia = materias.find(m => m.id === materiaId) ?? null;
  const donaDoAssunto = materias.find(m => m.topicos.some(t => t.id === assuntoId));
  const assunto = donaDoAssunto?.topicos.find(t => t.id === assuntoId);
  const todos = materias.flatMap(m => m.topicos);
  const feitos = todos.filter(t => t.concluido).length;
  const visiveis = materias
    .map(m => ({ m, assuntos: m.topicos.filter(t => filtro === 'todos' || t.concluido === (filtro === 'estudados')) }))
    .filter(({ assuntos }) => filtro === 'todos' || assuntos.length > 0);
  const aAbrir = aberta === undefined ? (visiveis.find(({ m }) => etapasLigadas(m).length && m.topicos.some(t => !t.concluido)) ?? visiveis[0])?.m.id : aberta;

  if (loading && materias.length === 0) return <><TopoDaTela titulo="Matérias" /><Skeleton className="mt-7 h-64 w-full" /></>;
  return (
    <div data-tutorial="edital-content">
      <TopoDaTela titulo="Matérias" texto={todos.length ? `${plural(materias.length, 'matéria', 'matérias')} e ${plural(todos.length, 'assunto', 'assuntos')}. ${feitos} já ${feitos === 1 ? 'estudado' : 'estudados'}.` : 'As matérias e os assuntos da prova.'}>
        {materias.length > 0 && <Button variant="outline" onClick={() => setJanela('importar')}>Importar assuntos</Button>}
        <Button onClick={() => setJanela('nova')} data-tutorial="adicionar-disciplina-button">Adicionar matéria</Button>
      </TopoDaTela>
      {materias.length === 0 ? (
        <p className="mt-7 max-w-prose">Coloque as matérias do seu edital. Você pode colar os assuntos de uma vez, um por linha.</p>
      ) : (
        <>
          <Escolha rotulo="Mostrar" opcoes={FILTROS} valor={filtro} onChange={setFiltro} className="mt-6" />
          {visiveis.length === 0 && <p className="mt-6">{filtro === 'estudados' ? 'Você ainda não marcou nenhum assunto como estudado.' : 'Você já estudou todos os assuntos.'}</p>}
          <ul className="mt-5">
            {visiveis.map(({ m, assuntos }) => {
              const prontos = m.topicos.filter(t => t.concluido).length;
              const expandida = aAbrir === m.id;
              const fora = etapasLigadas(m).length === 0;
              const cabecalho = (
                <button type="button" aria-expanded={expandida} onClick={() => setAberta(expandida ? null : m.id)}
                  className="grid min-h-[56px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 text-left sm:grid-cols-[minmax(0,1fr)_minmax(80px,260px)_130px_auto]">
                  <span className={cn('min-w-0 break-words text-[19px]', expandida ? 'text-[22px] font-bold' : 'font-semibold', fora && 'text-muted-foreground')}>{m.nome}</span>
                  <Barra valor={porcentagem(prontos, m.topicos.length)} className="order-3 max-sm:col-span-1 sm:order-none" />
                  <span className="order-4 whitespace-nowrap text-base text-muted-foreground sm:order-none">
                    {fora ? 'fora do plano' : m.topicos.length ? `${prontos} de ${plural(m.topicos.length, 'assunto', 'assuntos')}` : 'sem assuntos'}
                  </span>
                  <ChevronDownIcon className={cn('h-5 w-5 shrink-0 justify-self-end transition-transform', expandida && 'rotate-180')} />
                </button>
              );
              if (!expandida) return <li key={m.id} className="border-b border-border">{cabecalho}</li>;
              return (
                // Ao mexer, a matéria fica aberta mesmo que o último assunto dela seja marcado
                <Card as="li" key={m.id} onClickCapture={() => setAberta(m.id)} className="my-3 border-2 border-foreground px-4 pb-2 pt-1.5 sm:px-6">
                  {cabecalho}
                  {assuntos.length > 0 && (
                    <table className="w-full border-separate border-spacing-0">
                      <thead className="max-md:sr-only">
                        <tr>
                          <th className={TH}>Assunto</th><th className={`${TH} w-40`}>Teoria</th><th className={`${TH} w-28`}>Questões</th><th className={`${TH} w-24`}>Revisões</th><th className={`${TH} w-24 !text-right`}>Acertos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assuntos.map(t => <LinhaAssunto key={t.id} materia={m} assunto={t} etapas={porAssunto.get(t.id)} minutos={Math.round(minutos.get(t.id) ?? 0)} onAbrir={() => setAssuntoId(t.id)} />)}
                      </tbody>
                    </table>
                  )}
                  <div className="flex flex-wrap gap-x-6">
                    <button type="button" className="link min-h-12" aria-label={`Ajustar ${m.nome}`} onClick={() => setMateriaId(m.id)}>Ajustar matéria</button>
                    {m.topicos.length > prontos && (
                      <BotaoConfirmar neutro texto="Já estudei tudo" confirmar={`Marcar ${plural(m.topicos.length - prontos, 'assunto', 'assuntos')}?`} disabled={ocupado} onConfirmar={() => marcarEstudados(m.topicos.filter(t => !t.concluido).map(t => t.id))} />
                    )}
                  </div>
                </Card>
              );
            })}
          </ul>
        </>
      )}

      <Modal isOpen={!!janela || !!materia} onClose={() => { setJanela(null); setMateriaId(null); }} size="md">
        {janela === 'importar' && <ImportarModal materias={materias} onClose={() => setJanela(null)} />}
        {(janela === 'nova' || materia) && <MateriaModal key={materiaId ?? 'nova'} materia={materia} onClose={() => { setJanela(null); setMateriaId(null); }} />}
      </Modal>
      <Modal isOpen={!!assunto} onClose={() => setAssuntoId(null)} size="md">
        {assunto && donaDoAssunto && <AssuntoModal key={assunto.id} materia={donaDoAssunto} assunto={assunto} onClose={() => setAssuntoId(null)} />}
      </Modal>
    </div>
  );
};

export default EditalPlano;
