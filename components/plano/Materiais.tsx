import React, { useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { normalizarLink } from '../../utils/links';
import { ordenarAssuntos } from '../../utils/motorCiclo';
import { TD, TH } from '../estudar/pecas';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const Link: React.FC<{ href: string; rotulo: string; children: React.ReactNode }> = ({ href, rotulo, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={rotulo} className="link inline-flex min-h-11 items-center">{children}</a>
);

/** Tudo que o mentor ligou aos assuntos, em um lugar só. */
const Materiais: React.FC = () => {
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const { materiais, cadernos } = useMetasStore();
  const [materiaId, setMateriaId] = useState('');
  const [busca, setBusca] = useState('');

  const linhas = disciplinas.filter(d => !d.is_deck_only).flatMap(d => {
    const daMateria = normalizarLink(cadernos.links[d.id] ?? '');
    return [
      ...(daMateria ? [{ id: d.id, materiaId: d.id, materia: d.nome, titulo: `${d.nome}, matéria toda`, dicas: [] as string[], links: [] as string[], caderno: daMateria }] : []),
      ...ordenarAssuntos(d.topicos).map(t => ({
        id: t.id, materiaId: d.id, materia: d.nome, titulo: t.titulo, dicas: materiais[t.id]?.dicas ?? [],
        links: (materiais[t.id]?.links ?? []).filter(l => l !== normalizarLink(cadernos.links[t.id] ?? '')), caderno: normalizarLink(cadernos.links[t.id] ?? ''),
      })),
    ];
  }).filter(l => l.dicas.length || l.links.length || l.caderno);

  if (linhas.length === 0) return <p className="mt-7 max-w-prose">Ainda não há nada aqui. Quando seu mentor colocar aulas, cadernos de questões ou dicas nos assuntos, tudo aparece nesta tela.</p>;
  const materias = disciplinas.filter(d => linhas.some(l => l.materiaId === d.id));
  const visiveis = linhas.filter(l => (!materiaId || l.materiaId === materiaId) && semAcento(l.titulo).includes(semAcento(busca.trim())));
  return (
    <div className="mt-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="materiais-materia" label="Matéria" value={materiaId} onChange={e => setMateriaId(e.target.value)} options={[{ value: '', label: 'Todas' }, ...materias.map(m => ({ value: m.id, label: m.nome }))]} />
        <Input id="materiais-busca" label="Buscar assunto" type="search" value={busca} onChange={e => setBusca(e.target.value)} />
      </div>
      {cadernos.dica && linhas.some(l => l.caderno) && <p className="mt-5 max-w-prose whitespace-pre-line rounded-[12px] bg-muted px-5 py-4"><b>Sobre os cadernos: </b>{cadernos.dica}</p>}
      {visiveis.length === 0 ? <p className="mt-6">Nenhum assunto com esse nome.</p> : (
        <table className="mt-6 w-full table-fixed border-separate border-spacing-0">
          <thead className="max-md:sr-only"><tr><th className={`${TH} w-[36%]`}>Assunto</th><th className={TH}>Dica do mentor</th><th className={`${TH} w-44`}>Abrir</th></tr></thead>
          <tbody className="max-md:block max-md:border-t-2 max-md:border-foreground">
            {visiveis.map(l => (
              <tr key={l.id} className="max-md:block max-md:border-b max-md:border-border max-md:py-2">
                <td className={`${TD} max-md:block max-md:border-0 max-md:p-0`}>
                  <b className="block break-words font-semibold">{l.titulo}</b>
                  {!materiaId && l.id !== l.materiaId && <span className="text-base text-muted-foreground">{l.materia}</span>}
                </td>
                <td className={`${TD} whitespace-pre-line break-words text-muted-foreground max-md:block max-md:border-0 max-md:p-0 max-md:empty:hidden`}>{l.dicas.join('\n')}</td>
                <td className={`${TD} !py-0.5 max-md:block max-md:border-0 max-md:p-0`}>
                  <span className="flex flex-wrap gap-x-4">
                    {l.links.map((href, i) => <Link key={href} href={href} rotulo={`Abrir material${l.links.length > 1 ? ` ${i + 1}` : ''} de ${l.titulo}`}>Material{l.links.length > 1 ? ` ${i + 1}` : ''}</Link>)}
                    {l.caderno && <Link href={l.caderno} rotulo={`Abrir caderno de ${l.titulo}`}>Caderno</Link>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default Materiais;
