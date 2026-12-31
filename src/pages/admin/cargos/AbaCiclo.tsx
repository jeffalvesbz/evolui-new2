import React, { useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from '../../../../components/icons';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Select } from '../../../../components/ui/Select';
import { formatarMinutos, mover, novaEtapa, somarMinutos, type PlanoCargo } from '../../../../utils/planoCargo';
import BotaoIcone from './BotaoIcone';

const AbaCiclo: React.FC<{ plano: PlanoCargo; onMudar: (plano: PlanoCargo) => void }> = ({ plano, onMudar }) => {
  const [escolhida, setEscolhida] = useState('');
  const [minutos, setMinutos] = useState('60');

  if (plano.materias.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
        Adicione as matérias primeiro. O ciclo é a ordem em que elas se repetem.
      </p>
    );
  }

  const materiaId = plano.materias.some(m => m.id === escolhida) ? escolhida : plano.materias[0].id;
  const total = Number(minutos);
  const valido = Number.isInteger(total) && total >= 1 && total <= 1440;
  const trocar = (ciclo: PlanoCargo['ciclo']) => onMudar({ ...plano, ciclo });

  const adicionar = (e: React.FormEvent) => {
    e.preventDefault();
    if (valido) trocar([...plano.ciclo, novaEtapa(materiaId, total)]);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={adicionar} className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto]">
        <Select id="ciclo-materia" label="Matéria" value={materiaId} onChange={e => setEscolhida(e.target.value)}
          options={plano.materias.map(m => ({ value: m.id, label: m.nome }))} />
        <Input id="ciclo-minutos" label="Minutos" type="number" inputMode="numeric" min={1} max={1440} value={minutos} onChange={e => setMinutos(e.target.value)} />
        <Button type="submit" disabled={!valido}>Adicionar</Button>
      </form>

      {plano.ciclo.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
          O ciclo serve para quem não tem horário fixo: o aluno segue a ordem e, no fim, recomeça. É opcional.
        </p>
      ) : (
        <div className="rounded-2xl border border-border bg-card px-4 py-2">
          <ol className="divide-y divide-border">
            {plano.ciclo.map((etapa, i) => {
              const nome = plano.materias.find(m => m.id === etapa.materiaId)?.nome ?? '';
              return (
                <li key={etapa.id} className="flex items-center gap-1 py-1.5">
                  <span className="w-7 shrink-0 text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 font-medium">{nome}</span>
                  <span className="shrink-0 px-2 text-sm text-muted-foreground">{formatarMinutos(etapa.minutos)}</span>
                  <BotaoIcone icon={ArrowUpIcon} label={`Subir ${nome}`} disabled={i === 0} onClick={() => trocar(mover(plano.ciclo, i, -1))} />
                  <BotaoIcone icon={ArrowDownIcon} label={`Descer ${nome}`} disabled={i === plano.ciclo.length - 1} onClick={() => trocar(mover(plano.ciclo, i, 1))} />
                  <BotaoIcone icon={Trash2Icon} label={`Tirar ${nome} do ciclo`} perigo onClick={() => trocar(plano.ciclo.filter(x => x.id !== etapa.id))} />
                </li>
              );
            })}
          </ol>
          <p className="border-t border-border py-3 text-sm text-muted-foreground">
            Uma volta completa leva {formatarMinutos(somarMinutos(plano.ciclo))}.
          </p>
        </div>
      )}
    </div>
  );
};

export default AbaCiclo;
