import React, { useEffect, useMemo, useState } from 'react';
import { useRevisoes } from '../hooks/useRevisoes';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useRevisoesStore } from '../stores/useRevisoesStore';
import type { Revisao } from '../types';
import { RefreshCwIcon, SearchIcon } from './icons';
import RevisaoCard from './RevisaoCard';
import { toast } from './Sonner';
import { Button } from './ui/Button';
import { Skeleton } from './ui/Skeleton';

type Aba = 'fazer' | 'proximas' | 'concluidas';

const RevisoesPage: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const fetchRevisoes = useRevisoesStore(state => state.fetchRevisoes);
  const findTopicById = useDisciplinasStore(state => state.findTopicById);
  const r = useRevisoes();
  const [aba, setAba] = useState<Aba>('fazer');
  const [busca, setBusca] = useState('');
  const [dificuldade, setDificuldade] = useState('');

  useEffect(() => {
    if (editalId) fetchRevisoes(editalId).catch(erro => console.error('Erro ao carregar revisões:', erro));
  }, [editalId, fetchRevisoes]);

  const filtrar = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (lista: Revisao[]) =>
      lista.filter(item => {
        if (dificuldade && item.dificuldade !== dificuldade) return false;
        if (!termo) return true;
        const info = findTopicById(item.topico_id);
        return [item.conteudo, info?.disciplina?.nome, info?.topico?.titulo].some(t => t?.toLowerCase().includes(termo));
      });
  }, [busca, dificuldade, findTopicById]);

  const atualizar = async () => {
    try {
      if (editalId) await fetchRevisoes(editalId);
      await r.atualizarStatusAtrasadas();
      toast.success('Revisões atualizadas.');
    } catch {
      toast.error('Não foi possível atualizar as revisões.');
    }
  };

  const abas: { id: Aba; label: string; total: number; grupos: { titulo: string; itens: Revisao[] }[]; vazio: string }[] = [
    {
      id: 'fazer', label: 'Para fazer', total: r.atrasadas.length + r.pendentesHoje.length,
      grupos: [{ titulo: 'Atrasadas', itens: r.atrasadas }, { titulo: 'Hoje', itens: r.pendentesHoje }],
      vazio: 'Nada para revisar hoje. Quando você conclui um assunto, o Eleva agenda as revisões dele aqui.',
    },
    {
      id: 'proximas', label: 'Próximas', total: r.programadas.length,
      grupos: [
        { titulo: 'Amanhã', itens: r.programadasAmanha },
        { titulo: 'Próximos 7 dias', itens: r.programadasProximaSemana },
        { titulo: 'Mais adiante', itens: r.programadasFuturas },
      ],
      vazio: 'Nenhuma revisão agendada para os próximos dias.',
    },
    {
      id: 'concluidas', label: 'Concluídas', total: r.concluidas.length,
      grupos: [{ titulo: '', itens: r.concluidas }],
      vazio: 'As revisões que você concluir ficam guardadas aqui.',
    },
  ];
  const atual = abas.find(a => a.id === aba)!;
  const grupos = atual.grupos.map(g => ({ ...g, itens: filtrar(g.itens) })).filter(g => g.itens.length);
  const filtrando = !!busca.trim() || !!dificuldade;
  const totalHoje = r.pendentesHoje.length + r.concluidasHoje.length;

  return (
    <div data-tutorial="revisoes-content" className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Revisões</h1>
          <p className="mt-1.5 text-muted-foreground">
            {!editalId ? 'Selecione um edital para ver suas revisões.'
              : totalHoje ? `${r.concluidasHoje.length} de ${totalHoje} revisões de hoje concluídas`
              : 'Nenhuma revisão marcada para hoje'}
          </p>
        </div>
        <Button size="sm" variant="outline" className="bg-card" disabled={r.loading || !editalId} leftIcon={<RefreshCwIcon className="h-4 w-4" />} onClick={atualizar}>
          Atualizar
        </Button>
      </header>

      {editalId && (
        <>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div role="tablist" aria-label="Situação" className="flex rounded-xl bg-muted p-1">
              {abas.map(a => (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={aba === a.id}
                  onClick={() => setAba(a.id)}
                  className={`h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-[15px] transition-colors sm:px-4 ${aba === a.id ? 'bg-card font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {a.label} <span className="tabular-nums text-muted-foreground">{a.total}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1 md:w-60">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  placeholder="Buscar assunto"
                  aria-label="Buscar assunto"
                  className="h-11 w-full rounded-lg border border-border bg-input pl-10 pr-3 text-[15px] placeholder:text-muted-foreground"
                />
              </div>
              <select value={dificuldade} onChange={e => setDificuldade(e.target.value)} aria-label="Dificuldade" className="h-11 rounded-lg border border-border bg-input px-3 text-[15px]">
                <option value="">Dificuldade</option>
                <option value="fácil">Fácil</option>
                <option value="médio">Médio</option>
                <option value="difícil">Difícil</option>
              </select>
            </div>
          </div>

          {r.loading && !r.revisoes.length ? (
            <Skeleton className="h-64 w-full rounded-2xl" />
          ) : grupos.length === 0 ? (
            <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
              {filtrando ? 'Nenhuma revisão corresponde ao filtro.' : atual.vazio}
            </p>
          ) : (
            grupos.map(g => (
              <section key={g.titulo}>
                {g.titulo && <h2 className="mb-2 text-lg font-semibold">{g.titulo}</h2>}
                <ul className="divide-y divide-border rounded-2xl border border-border bg-card px-5">
                  {g.itens.map(item => (
                    <RevisaoCard key={item.id} revisao={item} onConcluir={r.concluirRevisao} onReagendar={r.reagendarRevisao} onRemover={r.removeRevisao} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
};

export default RevisoesPage;
