import React, { useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, Trash2Icon } from '../../../../components/icons';
import { toast } from '../../../../components/Sonner';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Textarea } from '../../../../components/ui/Textarea';
import {
  contarUsos, lerLista, mover, novaMateria, novoAssunto, removerAssunto, removerMateria,
  type MateriaPlano, type PlanoCargo,
} from '../../../../utils/planoCargo';
import BotaoIcone from './BotaoIcone';

interface AbaProps {
  plano: PlanoCargo;
  onMudar: (plano: PlanoCargo) => void;
}

/** Nome editável no lugar. Vazio volta ao anterior. */
const NomeEditavel: React.FC<{ valor: string; label: string; className?: string; onSalvar: (nome: string) => void }> = ({
  valor, label, className = '', onSalvar,
}) => {
  const [texto, setTexto] = useState<string | null>(null);
  const confirmar = () => {
    const nome = texto?.trim();
    if (nome && nome !== valor) onSalvar(nome);
    setTexto(null);
  };
  return (
    <input
      aria-label={label}
      value={texto ?? valor}
      onChange={e => setTexto(e.target.value)}
      onBlur={confirmar}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setTexto(null);
      }}
      className={`h-9 min-w-0 flex-1 truncate rounded-lg border border-transparent bg-transparent px-2 transition-colors hover:border-border focus:border-primary focus:outline-none ${className}`}
    />
  );
};

const confirmarUso = (nome: string, usos: number) =>
  usos === 0 ||
  window.confirm(`“${nome}” aparece ${usos === 1 ? '1 vez' : `${usos} vezes`} nas semanas e no ciclo. Tirar de lá também?`);

const Materia: React.FC<AbaProps & { materia: MateriaPlano; indice: number }> = ({ plano, onMudar, materia, indice }) => {
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState('');

  const trocar = (nova: MateriaPlano) =>
    onMudar({ ...plano, materias: plano.materias.map(m => (m.id === nova.id ? nova : m)) });

  const adicionar = () => {
    const nomes = lerLista(texto, materia.assuntos);
    if (nomes.length === 0) {
      toast.error('Esses assuntos já estão na matéria.');
      return;
    }
    trocar({ ...materia, assuntos: [...materia.assuntos, ...nomes.map(novoAssunto)] });
    setTexto('');
  };

  return (
    <li className="px-3 py-2 sm:px-4">
      <div className="flex items-center gap-1">
        <NomeEditavel
          valor={materia.nome}
          label={`Nome da matéria ${materia.nome}`}
          className="font-semibold"
          onSalvar={nome => trocar({ ...materia, nome })}
        />
        <button
          type="button"
          aria-expanded={aberta}
          onClick={() => setAberta(a => !a)}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {materia.assuntos.length === 1 ? '1 assunto' : `${materia.assuntos.length} assuntos`}
          <ChevronDownIcon className={`h-4 w-4 transition-transform ${aberta ? 'rotate-180' : ''}`} />
        </button>
        <div className="hidden sm:flex">
          <BotaoIcone icon={ArrowUpIcon} label={`Subir ${materia.nome}`} disabled={indice === 0}
            onClick={() => onMudar({ ...plano, materias: mover(plano.materias, indice, -1) })} />
          <BotaoIcone icon={ArrowDownIcon} label={`Descer ${materia.nome}`} disabled={indice === plano.materias.length - 1}
            onClick={() => onMudar({ ...plano, materias: mover(plano.materias, indice, 1) })} />
        </div>
        <BotaoIcone icon={Trash2Icon} label={`Excluir ${materia.nome}`} perigo
          onClick={() => {
            const usos = contarUsos(plano, materia.id);
            const ok = usos > 0
              ? confirmarUso(materia.nome, usos)
              : materia.assuntos.length === 0 || window.confirm(`Excluir “${materia.nome}” e os assuntos dela?`);
            if (ok) onMudar(removerMateria(plano, materia.id));
          }} />
      </div>

      {aberta && (
        <div className="mb-3 ml-2 mt-1 space-y-3 border-l border-border pl-3 sm:pl-4">
          {materia.assuntos.length > 0 && (
            <ul>
              {materia.assuntos.map((assunto, i) => (
                <li key={assunto.id} className="flex items-center">
                  <NomeEditavel
                    valor={assunto.nome}
                    label={`Nome do assunto ${assunto.nome}`}
                    onSalvar={nome =>
                      trocar({ ...materia, assuntos: materia.assuntos.map(a => (a.id === assunto.id ? { ...a, nome } : a)) })}
                  />
                  <div className="hidden sm:flex">
                    <BotaoIcone icon={ArrowUpIcon} label={`Subir ${assunto.nome}`} disabled={i === 0}
                      onClick={() => trocar({ ...materia, assuntos: mover(materia.assuntos, i, -1) })} />
                    <BotaoIcone icon={ArrowDownIcon} label={`Descer ${assunto.nome}`} disabled={i === materia.assuntos.length - 1}
                      onClick={() => trocar({ ...materia, assuntos: mover(materia.assuntos, i, 1) })} />
                  </div>
                  <BotaoIcone icon={Trash2Icon} label={`Excluir ${assunto.nome}`} perigo
                    onClick={() => {
                      if (confirmarUso(assunto.nome, contarUsos(plano, assunto.id))) onMudar(removerAssunto(plano, assunto.id));
                    }} />
                </li>
              ))}
            </ul>
          )}
          <Textarea
            id={`assuntos-${materia.id}`}
            label="Adicionar assuntos"
            helperText="Um por linha. Dá para colar a lista do edital."
            rows={3}
            value={texto}
            onChange={e => setTexto(e.target.value)}
          />
          <Button size="sm" variant="outline" disabled={!texto.trim()} onClick={adicionar}>Adicionar assuntos</Button>
        </div>
      )}
    </li>
  );
};

const AbaMaterias: React.FC<AbaProps> = ({ plano, onMudar }) => {
  const [nome, setNome] = useState('');

  const adicionar = (e: React.FormEvent) => {
    e.preventDefault();
    const [novo] = lerLista(nome, plano.materias);
    if (!novo) {
      if (nome.trim()) toast.error('Essa matéria já está no plano.');
      return;
    }
    onMudar({ ...plano, materias: [...plano.materias, novaMateria(novo)] });
    setNome('');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={adicionar} className="flex gap-3">
        <Input aria-label="Nome da matéria" placeholder="Nome da matéria" value={nome} onChange={e => setNome(e.target.value)} maxLength={120} />
        <Button type="submit" className="shrink-0" disabled={!nome.trim()}>Adicionar</Button>
      </form>
      {plano.materias.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
          Comece pelas matérias do cargo. Elas aparecem depois na hora de montar as semanas e o ciclo.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {plano.materias.map((materia, i) => (
            <Materia key={materia.id} materia={materia} indice={i} plano={plano} onMudar={onMudar} />
          ))}
        </ul>
      )}
    </div>
  );
};

export default AbaMaterias;
