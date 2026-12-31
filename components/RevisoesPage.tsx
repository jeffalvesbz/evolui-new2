import React, { useMemo, useState } from 'react';
import { cn } from '../lib/utils';
import { useCadernoErrosStore } from '../stores/useCadernoErrosStore';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useMetasStore } from '../stores/useMetasStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import { useUiStore } from '../stores/useUiStore';
import type { CadernoErro, Revisao } from '../types';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import { normalizarLink } from '../utils/links';
import { historicoDoAssunto } from '../utils/resumos';
import { agendaDeRevisoes, agruparRevisoes, diaDaRevisao, type AssuntoParaRevisar } from '../utils/revisoes';
import { FormularioDeConclusao } from './ConcluirMetaModal';
import { iniciarMeta } from './estudar/iniciarMeta';
import { ACERTO_BAIXO, Escolha, plural, quando, SemPlano, TD, TH, TopoDaTela } from './estudar/pecas';
import { diaRelativo, porExtenso } from './plano/datas';
import { DiasModal, emTexto } from './plano/regras';
import ModalSimples, { BotaoConfirmar } from './plano/ModalSimples';
import EscolherAssunto from './questoes/EscolherAssunto';
import RefazerErros from './questoes/RefazerErros';
import { Card } from './shadcn/card';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

const FEITAS_POR_VEZ = 20;
const BOTAO_LINK = 'inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-5 font-semibold transition-colors hover:bg-background';

/** O que ajuda a revisar um assunto: quando estudou, quanto acertou, o que errou e o material do mentor. */
const useSobreOAssunto = () => {
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const erros = useCadernoErrosStore(state => state.erros);
  const { materiais, cadernos } = useMetasStore();
  const hoje = getSaoPauloDateISO();
  return ({ topico_id, disciplinaId }: Revisao) => {
    const { acertos, diasDesdeUltimo } = historicoDoAssunto(sessoes, topico_id, hoje);
    const materia = disciplinas.find(d => d.topicos.some(t => t.id === topico_id)) ?? disciplinas.find(d => d.id === disciplinaId);
    return {
      acertos,
      diasDesdeUltimo,
      materia: materia?.nome ?? '',
      erros: erros.filter(e => !e.resolvido && e.topicoId === topico_id),
      links: [...(materiais[topico_id]?.links ?? []), normalizarLink(cadernos.links[topico_id] ?? '')].filter((l, i, todos): l is string => !!l && todos.indexOf(l) === i),
    };
  };
};
type Sobre = ReturnType<ReturnType<typeof useSobreOAssunto>>;

const haQuantoTempo = (dias: number | null) => (dias === null ? 'sem registro' : dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`);

type Janela =
  | { tipo: 'marcar' }
  | { tipo: 'datas'; chave: string }
  | { tipo: 'concluir'; revisao: Revisao }
  | { tipo: 'erros'; erros: CadernoErro[] }
  | { tipo: 'ritmo' };

const ParaHoje: React.FC<{ assunto: AssuntoParaRevisar; sobre: Sobre; hoje: string; abrir: (janela: Janela) => void }> = ({ assunto, sobre, hoje, abrir }) => {
  const revisao = assunto.revisoes[0];
  const meta = useMetasStore(state => state.metas.find(m => m.revisao_id === revisao.id && m.status === 'pendente'));
  const { ocupado, motorAtivo, porRevisaoNaFila } = useMetasStore();
  const emAndamento = useEstudosStore(state => !!state.sessaoAtual && (meta ? state.sessaoAtual.metaId === meta.id : state.sessaoAtual.topico.id === revisao.topico_id));
  const abrirMeta = useUiStore(state => state.openMetaModal);

  const comecar = async () => {
    if (meta) return iniciarMeta(meta);
    const { sessaoAtual, iniciarSessao } = useEstudosStore.getState();
    if (sessaoAtual) return void toast.warning('Encerre o cronômetro em andamento antes de começar outra revisão.');
    if (motorAtivo) {
      if (!(await porRevisaoNaFila(revisao))) return;
      const nova = useMetasStore.getState().metas.find(m => m.revisao_id === revisao.id && m.status === 'pendente');
      if (nova) return iniciarMeta(nova);
    }
    iniciarSessao({ id: revisao.topico_id, nome: revisao.conteudo, disciplinaId: revisao.disciplinaId }, 'cronometro');
  };

  return (
    <Card as="li" className="border-transparent border-l-4 border-l-revisao bg-muted px-5 py-4 sm:px-6 sm:py-5">
      <h3 className="break-words text-xl font-bold leading-tight sm:text-[22px]">{revisao.conteudo}</h3>
      <p className="mt-1 flex flex-wrap gap-x-4 text-muted-foreground">
        {sobre.materia && <span>{sobre.materia}</span>}
        <span>Último estudo {haQuantoTempo(sobre.diasDesdeUltimo)}</span>
        {sobre.acertos !== null && <span className={sobre.acertos < ACERTO_BAIXO ? 'font-semibold text-destructive' : ''}>{sobre.acertos}% de acertos</span>}
        {assunto.dia < hoje && <span className="font-semibold text-destructive">atrasada desde {porExtenso(assunto.dia, 'dd/MM')}</span>}
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <Button className="!min-h-11 !px-5" disabled={ocupado} aria-label={`${emAndamento ? 'Continuar' : 'Revisar'} ${revisao.conteudo}`} onClick={comecar}>{emAndamento ? 'Continuar' : 'Revisar'}</Button>
        <button type="button" className={BOTAO_LINK} aria-label={`Já revisei ${revisao.conteudo}`} onClick={() => (meta ? abrirMeta(meta.id) : abrir({ tipo: 'concluir', revisao }))}>Já revisei</button>
        {sobre.erros.length > 0 && (
          <button type="button" className={BOTAO_LINK} onClick={() => abrir({ tipo: 'erros', erros: sobre.erros })}>Refazer {plural(sobre.erros.length, 'erro', 'erros')}</button>
        )}
        {sobre.links.map((href, i) => <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center px-2">Material{sobre.links.length > 1 && ` ${i + 1}`}</a>)}
        <button type="button" className="link min-h-11 px-2" aria-label={`Mudar dia de ${revisao.conteudo}`} onClick={() => abrir({ tipo: 'datas', chave: assunto.chave })}>Mudar dia</button>
      </div>
    </Card>
  );
};

const Agenda: React.FC<{ revisoes: Revisao[]; hoje: string }> = ({ revisoes, hoje }) => (
  <section aria-labelledby="agenda-revisoes" className="rounded-[12px] bg-muted p-5 sm:p-6">
    <h2 id="agenda-revisoes" className="text-[22px] font-bold">Próximos 14 dias</h2>
    <ol className="mt-4 grid grid-cols-7 gap-1.5">
      {agendaDeRevisoes(revisoes, hoje).map(({ dia, total }) => (
        <li key={dia} aria-label={`${diaRelativo(dia, hoje)}: ${total ? plural(total, 'revisão', 'revisões') : 'nenhuma'}`} className={cn('flex flex-col items-center rounded-[8px] py-2', dia === hoje && 'ring-2 ring-foreground')}>
          <span aria-hidden="true" className="text-sm text-muted-foreground">{porExtenso(dia, 'EEEEE')}</span>
          <span aria-hidden="true" className="text-sm">{porExtenso(dia, 'd')}</span>
          <span aria-hidden="true" className={cn('mt-1.5 flex h-9 w-9 items-center justify-center rounded-full font-bold tabular-nums', total ? 'bg-revisao text-background' : 'text-muted-foreground')}>{total || '–'}</span>
        </li>
      ))}
    </ol>
  </section>
);

const MarcarRevisao: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { marcarRevisao, ocupado } = useMetasStore();
  const hoje = getSaoPauloDateISO();
  const [assunto, setAssunto] = useState({ disciplinaId: '', topicoId: '' });
  const [data, setData] = useState(addDaysISO(hoje, 1));
  const [aviso, setAviso] = useState('');
  const salvar = async () => {
    const encontrado = useDisciplinasStore.getState().findTopicById(assunto.topicoId);
    if (!encontrado) return setAviso('Escolha a matéria e o assunto.');
    if (!data || data < hoje) return setAviso('Escolha hoje ou um dia que ainda vem.');
    if (await marcarRevisao({ ...assunto, conteudo: encontrado.topico.titulo, data })) {
      toast.success('Revisão marcada.');
      onClose();
    }
  };
  return (
    <ModalSimples titulo="Marcar revisão" onClose={onClose} onEnviar={salvar} onMudar={() => setAviso('')} enviar="Marcar" ocupado={ocupado}>
      <EscolherAssunto id="revisao" {...assunto} onChange={(disciplinaId, topicoId) => setAssunto({ disciplinaId, topicoId })} className="grid gap-4 sm:grid-cols-2" />
      <Input id="revisao-dia" label="Dia" type="date" min={hoje} value={data} onChange={e => setData(e.target.value)} />
      {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
    </ModalSimples>
  );
};

/** Todas as datas de um assunto, para mudar ou tirar cada uma. */
const DatasDoAssunto: React.FC<{ assunto: AssuntoParaRevisar; onClose: () => void }> = ({ assunto, onClose }) => {
  const { mudarRevisao, excluirRevisao, ocupado } = useMetasStore();
  const hoje = getSaoPauloDateISO();
  const [datas, setDatas] = useState<Record<string, string>>(() => Object.fromEntries(assunto.revisoes.map(r => [r.id, diaDaRevisao(r)])));
  const [aviso, setAviso] = useState('');
  const salvar = async () => {
    const mudadas = assunto.revisoes.filter(r => datas[r.id] !== diaDaRevisao(r));
    if (mudadas.some(r => !datas[r.id] || datas[r.id] < hoje)) return setAviso('Escolha hoje ou um dia que ainda vem.');
    for (const r of mudadas) if (!(await mudarRevisao(r.id, datas[r.id]))) return;
    onClose();
  };
  return (
    <ModalSimples titulo={assunto.revisoes[0].conteudo} onClose={onClose} onEnviar={salvar} onMudar={() => setAviso('')} enviar="Salvar" ocupado={ocupado}>
      <ul className="space-y-3">
        {assunto.revisoes.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-end gap-x-5 gap-y-1">
            <Input id={`dia-${r.id}`} label={i === 0 ? 'Próxima revisão' : `${i + 1}ª revisão`} type="date" min={hoje} value={datas[r.id] ?? ''} onChange={e => setDatas(d => ({ ...d, [r.id]: e.target.value }))} containerClassName="min-w-0 flex-1 basis-44" />
            <BotaoConfirmar texto="Excluir" confirmar="Excluir mesmo?" disabled={ocupado} onConfirmar={async () => { if (await excluirRevisao(r.id) && assunto.revisoes.length === 1) onClose(); }} />
          </li>
        ))}
      </ul>
      {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
    </ModalSimples>
  );
};

const RevisoesPage: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { revisoes, loading } = useRevisoesStore();
  const { reposicao } = useMetasStore();
  const sobreOAssunto = useSobreOAssunto();
  const [ver, setVer] = useState<'proximas' | 'feitas'>('proximas');
  const [limite, setLimite] = useState(FEITAS_POR_VEZ);
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const hoje = getSaoPauloDateISO();

  const { paraHoje, proximas } = useMemo(() => agruparRevisoes(revisoes, hoje), [revisoes, hoje]);
  const feitas = useMemo(
    () => revisoes.filter(r => r.status === 'concluida').sort((a, b) => (b.data_conclusao ?? b.data_prevista).localeCompare(a.data_conclusao ?? a.data_prevista)),
    [revisoes]
  );
  if (!editalId) return <SemPlano titulo="Revisões" />;

  const atrasadas = paraHoje.filter(a => a.dia < hoje).length;
  const editando = janela?.tipo === 'datas' ? [...paraHoje, ...proximas].find(a => a.chave === janela.chave) : undefined;

  return (
    <div data-tutorial="revisoes-content" className="text-[17px]">
      <TopoDaTela
        titulo="Revisões"
        texto={loading && !revisoes.length ? 'Carregando...' : paraHoje.length
          ? `${plural(paraHoje.length, 'assunto', 'assuntos')} para revisar hoje${atrasadas ? `, ${atrasadas === 1 ? '1 atrasado' : `${atrasadas} atrasados`}` : ''}.`
          : 'Nada para revisar hoje.'}
      >
        <Button variant="outline" onClick={() => setJanela({ tipo: 'marcar' })}>Marcar revisão</Button>
      </TopoDaTela>

      <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-labelledby="para-hoje" className="min-w-0">
          <h2 id="para-hoje" className="sr-only">Para hoje</h2>
          {paraHoje.length ? (
            <ol className="space-y-3">
              {paraHoje.map(a => <ParaHoje key={a.revisoes[0].id} assunto={a} sobre={sobreOAssunto(a.revisoes[0])} hoje={hoje} abrir={setJanela} />)}
            </ol>
          ) : (
            <p className="rounded-[12px] bg-muted px-6 py-8">
              {proximas[0] ? `A próxima é ${proximas[0].revisoes[0].conteudo}, ${diaRelativo(proximas[0].dia, hoje).toLowerCase()}.` : 'Termine um assunto e as revisões dele aparecem aqui, já com o dia marcado.'}
            </p>
          )}
        </section>
        <div className="space-y-6">
          <Agenda revisoes={revisoes} hoje={hoje} />
          <p className="px-1 text-muted-foreground">
            Assunto terminado volta para revisão depois de {emTexto(reposicao.revisoes)} dias.{' '}
            <button type="button" className="link" onClick={() => setJanela({ tipo: 'ritmo' })}>Mudar dias</button>
          </p>
        </div>
      </div>

      {(proximas.length > 0 || feitas.length > 0) && (
        <section aria-labelledby="outras-revisoes" className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="outras-revisoes" className="text-[26px] font-bold tracking-[-0.01em]">{ver === 'proximas' ? 'O que vem depois' : 'Já revisado'}</h2>
            <Escolha rotulo="Mostrar" opcoes={[['proximas', 'Próximas'], ['feitas', 'Feitas']]} valor={ver} onChange={setVer} />
          </div>
          {ver === 'proximas' ? (
            proximas.length === 0 ? <p className="mt-4 text-muted-foreground">Nenhuma revisão marcada para os próximos dias.</p> : (
              <table className="mt-4 w-full">
                <thead><tr><th className={TH}>Assunto</th><th className={`${TH} hidden md:table-cell`}>Último estudo</th><th className={`${TH} hidden text-right sm:table-cell`}>Acertos</th><th className={`${TH} sm:pl-6`}>Revisar</th><th className={`${TH} hidden md:table-cell`}>Depois</th></tr></thead>
                <tbody>
                  {proximas.map(({ chave, revisoes: [proxima, ...depois], dia }) => {
                    const sobre = sobreOAssunto(proxima);
                    return (
                      <tr key={chave}>
                        <td className={`${TD} w-full break-words`}>
                          <button type="button" aria-label={`Mudar datas de ${proxima.conteudo}`} className="block min-h-6 text-left font-semibold leading-snug underline-offset-4 hover:underline" onClick={() => setJanela({ tipo: 'datas', chave })}>{proxima.conteudo}</button>
                          <span className="text-base text-muted-foreground">{sobre.materia}</span>
                        </td>
                        <td className={`${TD} hidden whitespace-nowrap text-muted-foreground md:table-cell`}>{haQuantoTempo(sobre.diasDesdeUltimo)}</td>
                        <td className={`${TD} hidden text-right font-bold sm:table-cell ${sobre.acertos !== null && sobre.acertos < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{sobre.acertos === null ? '–' : `${sobre.acertos}%`}</td>
                        <td className={`${TD} whitespace-nowrap font-semibold text-revisao sm:pl-6`}>{dia === addDaysISO(hoje, 1) ? 'amanhã' : quando(dia, hoje)}</td>
                        <td className={`${TD} hidden whitespace-nowrap text-muted-foreground md:table-cell`}>{depois.length ? depois.map(r => quando(diaDaRevisao(r), hoje)).join(', ') : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : feitas.length === 0 ? <p className="mt-4 text-muted-foreground">Nenhuma revisão feita ainda.</p> : (
            <>
              <ul className="mt-4 border-t-2 border-foreground">
                {feitas.slice(0, limite).map(r => (
                  <li key={r.id} className="flex items-baseline justify-between gap-4 border-b border-border py-3">
                    <span className="min-w-0"><b className="block break-words font-semibold leading-snug">{r.conteudo}</b><span className="text-base text-muted-foreground">{sobreOAssunto(r).materia}</span></span>
                    <span className="shrink-0 text-muted-foreground">{quando((r.data_conclusao ?? r.data_prevista).slice(0, 10), hoje)}</span>
                  </li>
                ))}
              </ul>
              {feitas.length > limite && <button type="button" className="link mt-2 min-h-11" onClick={() => setLimite(limite + FEITAS_POR_VEZ)}>Mostrar mais</button>}
            </>
          )}
        </section>
      )}

      <Modal isOpen={!!janela && (janela.tipo !== 'datas' || !!editando)} onClose={fechar} size="md">
        {janela?.tipo === 'marcar' && <MarcarRevisao onClose={fechar} />}
        {janela?.tipo === 'ritmo' && <DiasModal tipo="revisoes" onClose={fechar} />}
        {janela?.tipo === 'concluir' && <FormularioDeConclusao revisao={janela.revisao} onClose={fechar} />}
        {janela?.tipo === 'erros' && <RefazerErros erros={janela.erros} onClose={fechar} />}
        {editando && <DatasDoAssunto assunto={editando} onClose={fechar} />}
      </Modal>
    </div>
  );
};

export default RevisoesPage;
