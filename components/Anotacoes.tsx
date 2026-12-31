import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { SemPlano, TopoDaTela } from './estudar/pecas';
import { Card } from './shadcn/card';
import { Button } from './ui/Button';
import { Select } from './ui/Select';
import { Skeleton } from './ui/Skeleton';

const baixar = (nome: string, texto: string) => {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nome.replace(/[\\/:*?"<>|]/g, '')}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Um caderno por matéria. Salva sozinho quando a pessoa para de escrever. */
const Anotacoes: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { disciplinas, loading, updateDisciplina } = useDisciplinasStore();
  const materias = disciplinas.filter(d => !d.is_deck_only);
  const [escolhida, setEscolhida] = useState('');
  const [rascunhos, setRascunhos] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const atuais = useRef(rascunhos);
  atuais.current = rascunhos;
  const materia = materias.find(m => m.id === escolhida) ?? materias[0];

  const salvar = useCallback(async (id: string) => {
    const texto = atuais.current[id];
    if (texto === undefined) return;
    setSalvando(true);
    setFalhou(false);
    try {
      await updateDisciplina(id, { anotacoes: texto });
      // Quem continuou escrevendo durante o envio mantém o rascunho
      setRascunhos(({ [id]: atual, ...resto }) => (atual === undefined || atual === texto ? resto : { ...resto, [id]: atual }));
    } catch {
      setFalhou(true);
    } finally {
      setSalvando(false);
    }
  }, [updateDisciplina]);

  const rascunho = materia && rascunhos[materia.id];
  useEffect(() => {
    if (!materia || rascunho === undefined) return;
    const espera = window.setTimeout(() => salvar(materia.id), 1500);
    return () => window.clearTimeout(espera);
  }, [materia?.id, rascunho, salvar]);
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (Object.keys(atuais.current).length) e.preventDefault(); };
    window.addEventListener('beforeunload', avisar);
    return () => {
      window.removeEventListener('beforeunload', avisar);
      Object.keys(atuais.current).forEach(salvar);
    };
  }, [salvar]);

  if (!editalId) return <SemPlano titulo="Anotações" />;
  if (!materia) {
    return loading ? <><TopoDaTela titulo="Anotações" /><Skeleton className="mt-7 h-72 w-full" /></> : <TopoDaTela titulo="Anotações" texto="Adicione as matérias do edital para ter um caderno de cada uma." />;
  }
  const texto = rascunho ?? materia.anotacoes ?? '';
  const trocar = (id: string) => { salvar(materia.id); setEscolhida(id); };
  const estado = falhou ? 'Não salvou. Tente de novo.' : salvando ? 'Salvando...' : rascunho !== undefined ? 'Salva sozinho em um instante.' : texto ? 'Tudo salvo.' : '';

  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Anotações" texto="Um caderno para cada matéria.">
        <Button variant="outline" disabled={!texto.trim()} onClick={() => baixar(materia.nome, texto)}>Baixar</Button>
        <Button disabled={rascunho === undefined} loading={salvando} onClick={() => salvar(materia.id)}>Salvar</Button>
      </TopoDaTela>
      <div className="mt-7 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Select id="anotacoes-materia" label="Matéria" containerClassName="lg:hidden" value={materia.id} onChange={e => trocar(e.target.value)} options={materias.map(m => ({ value: m.id, label: m.nome }))} />
        <Card as="div" className="hidden border-transparent bg-muted p-3 lg:block">
          <ul aria-label="Cadernos">
            {materias.map(m => (
              <li key={m.id}>
                <button type="button" aria-current={m.id === materia.id || undefined} onClick={() => trocar(m.id)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left ${m.id === materia.id ? 'bg-background font-bold' : 'hover:bg-background'}`}>
                  <span className="min-w-0 flex-1 break-words">{m.nome}</span>
                  {!(rascunhos[m.id] ?? m.anotacoes)?.trim() && <span className="shrink-0 text-[15px] font-normal text-muted-foreground">vazio</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card as="section" aria-label={`Caderno de ${materia.nome}`} className="flex flex-col p-5 focus-within:border-foreground sm:p-7">
          <h2 className="text-2xl font-bold">{materia.nome}</h2>
          <textarea aria-label={`Anotações de ${materia.nome}`} value={texto} onChange={e => { setFalhou(false); setRascunhos({ ...rascunhos, [materia.id]: e.target.value }); }} placeholder="Escreva aqui o que quer lembrar."
            className="mt-3 min-h-[50vh] w-full flex-1 resize-y bg-transparent text-lg leading-relaxed placeholder:text-muted-foreground focus:outline-none" />
          <p role="status" className={`mt-2 min-h-6 text-base ${falhou ? 'text-destructive' : 'text-muted-foreground'}`}>{estado}</p>
        </Card>
      </div>
    </div>
  );
};

export default Anotacoes;
