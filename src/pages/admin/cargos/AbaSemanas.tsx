import React, { useMemo, useState } from 'react';
import { DIAS_SEMANA } from '../../../../components/TrilhaSemanal/types';
import { ArrowDownIcon, ArrowUpIcon, LinkIcon, PlusIcon, Trash2Icon } from '../../../../components/icons';
import { Button } from '../../../../components/ui/Button';
import { DIAS, MODALIDADE_LABEL, type DiaSemana } from '../../../../utils/metasDiarias';
import {
  duplicarSemana, formatarMinutos, mover, salvarAtividade, semanaVazia, somarMinutos,
  type AtividadePlano, type PlanoCargo, type SemanaPlano,
} from '../../../../utils/planoCargo';
import AtividadeModal from './AtividadeModal';
import BotaoIcone from './BotaoIcone';

const OPCOES_MINUTOS = [0, 30, 60, 90, 120, 150, 180, 240, 300, 360, 480];

const AbaSemanas: React.FC<{ plano: PlanoCargo; onMudar: (plano: PlanoCargo) => void }> = ({ plano, onMudar }) => {
  const [escolhida, setEscolhida] = useState(0);
  const [modal, setModal] = useState<{ dia: DiaSemana; atividade?: AtividadePlano } | null>(null);

  const indice = Math.min(escolhida, plano.semanas.length - 1);
  const semana = plano.semanas[indice];
  const vazia = DIAS.every(dia => semana[dia].length === 0);

  const nomes = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const m of plano.materias) {
      mapa.set(m.id, m.nome);
      for (const a of m.assuntos) mapa.set(a.id, a.nome);
    }
    return mapa;
  }, [plano.materias]);

  const trocarSemana = (nova: SemanaPlano) =>
    onMudar({ ...plano, semanas: plano.semanas.map((s, i) => (i === indice ? nova : s)) });

  const inserirSemana = (nova: SemanaPlano) => {
    onMudar({ ...plano, semanas: [...plano.semanas, nova] });
    setEscolhida(plano.semanas.length);
  };

  if (plano.materias.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
        Adicione as matérias primeiro. Depois você distribui os estudos pelos dias aqui.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {plano.semanas.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === indice}
            onClick={() => setEscolhida(i)}
            className={`h-9 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
              i === indice ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-border'
            }`}
          >
            Semana {i + 1}
          </button>
        ))}
        <Button size="sm" variant="ghost" leftIcon={<PlusIcon className="h-4 w-4" />} onClick={() => inserirSemana(semanaVazia())}>
          Nova semana
        </Button>
        <div className="flex gap-1 sm:ml-auto">
          <Button size="sm" variant="ghost" disabled={vazia} onClick={() => inserirSemana(duplicarSemana(semana))}>Duplicar</Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={plano.semanas.length === 1}
            onClick={() => {
              if (!vazia && !window.confirm(`Excluir a semana ${indice + 1} e tudo que está nela?`)) return;
              onMudar({ ...plano, semanas: plano.semanas.filter((_, i) => i !== indice) });
            }}
          >
            Excluir semana
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {DIAS_SEMANA.map(({ id, nome }) => {
          const dia = id as DiaSemana;
          const atividades = semana[dia];
          const usado = somarMinutos(atividades);
          const limite = plano.minutosPorDia[dia];
          const opcoes = [...new Set([...OPCOES_MINUTOS, limite])].sort((a, b) => a - b);
          return (
            <section key={dia} aria-label={nome} className="flex flex-col rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold">{nome}</h3>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  Tempo de estudo
                  <select
                    aria-label={`Tempo de estudo na ${nome}`}
                    value={limite}
                    onChange={e => onMudar({ ...plano, minutosPorDia: { ...plano.minutosPorDia, [dia]: Number(e.target.value) } })}
                    className="h-9 rounded-lg border border-border bg-input px-2 text-foreground focus:border-primary focus:outline-none"
                  >
                    {opcoes.map(m => <option key={m} value={m}>{m === 0 ? 'Folga' : formatarMinutos(m)}</option>)}
                  </select>
                </label>
              </div>

              {atividades.length > 0 && (
                <ul className="mt-3 divide-y divide-border">
                  {atividades.map((a, i) => {
                    const materia = nomes.get(a.materiaId) ?? '';
                    const titulo = a.assuntoId ? nomes.get(a.assuntoId) ?? materia : materia;
                    return (
                      <li key={a.id} className="flex items-center">
                        <button
                          type="button"
                          onClick={() => setModal({ dia, atividade: a })}
                          aria-label={`Editar ${titulo}`}
                          className="min-w-0 flex-1 rounded-lg py-2 pr-2 text-left hover:text-primary"
                        >
                          <span className="line-clamp-2 font-medium">{titulo}</span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            {[a.assuntoId && materia, MODALIDADE_LABEL[a.modalidade], formatarMinutos(a.minutos)].filter(Boolean).join(' · ')}
                          </span>
                          {a.dica && <span className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">Dica: {a.dica}</span>}
                        </button>
                        {a.link && (
                          <a
                            href={a.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir o link de ${titulo}`}
                            title="Abrir o link"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <LinkIcon className="h-[18px] w-[18px]" />
                          </a>
                        )}
                        {atividades.length > 1 && (
                          <>
                            <BotaoIcone icon={ArrowUpIcon} label={`Subir ${titulo}`} disabled={i === 0}
                              onClick={() => trocarSemana({ ...semana, [dia]: mover(atividades, i, -1) })} />
                            <BotaoIcone icon={ArrowDownIcon} label={`Descer ${titulo}`} disabled={i === atividades.length - 1}
                              onClick={() => trocarSemana({ ...semana, [dia]: mover(atividades, i, 1) })} />
                          </>
                        )}
                        <BotaoIcone icon={Trash2Icon} label={`Tirar ${titulo}`} perigo
                          onClick={() => trocarSemana({ ...semana, [dia]: atividades.filter(x => x.id !== a.id) })} />
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                <Button size="sm" variant="outline" leftIcon={<PlusIcon className="h-4 w-4" />} aria-label={`Adicionar atividade na ${nome}`}
                  onClick={() => setModal({ dia })}>
                  Atividade
                </Button>
                {usado > 0 && (
                  <p className={`text-right text-sm ${usado > limite ? 'font-medium text-destructive' : 'text-muted-foreground'}`}>
                    {usado > limite
                      ? `${formatarMinutos(usado)}, passa ${formatarMinutos(usado - limite)} do tempo`
                      : `${formatarMinutos(usado)} de ${formatarMinutos(limite)}`}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {modal && (
        <AtividadeModal
          materias={plano.materias}
          dia={modal.dia}
          atividade={modal.atividade}
          onClose={() => setModal(null)}
          onSalvar={(dia, dados) => {
            trocarSemana(salvarAtividade(semana, dia, dados));
            setModal(null);
          }}
        />
      )}
    </div>
  );
};

export default AbaSemanas;
