import React, { useMemo, useState } from 'react';
import { useCadernoErrosStore } from '../stores/useCadernoErrosStore';
import { useEditalStore } from '../stores/useEditalStore';
import type { CadernoErro } from '../types';
import { Barra, Lista } from './estudar/graficos';
import { Escolha, plural, SemPlano, TopoDaTela } from './estudar/pecas';
import { SearchIcon } from './icons';
import JanelaErro from './questoes/JanelaErro';
import RefazerErros from './questoes/RefazerErros';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';

const FILTROS = [['refazer', 'A refazer'], ['resolvidos', 'Resolvidos'], ['todos', 'Todos']] as const;
type Janela = { tipo: 'anotar'; erro?: CadernoErro } | { tipo: 'refazer'; erros: CadernoErro[] };

const CadernoErros: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { erros, loading } = useCadernoErrosStore();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>('refazer');
  const [materia, setMateria] = useState('');
  const [busca, setBusca] = useState('');
  const [janela, setJanela] = useState<Janela | null>(null);

  const pendentes = useMemo(() => erros.filter(e => !e.resolvido).sort((a, b) => a.data.localeCompare(b.data)), [erros]);
  const porMateria = useMemo(() => {
    const contagem = new Map<string, number>();
    for (const e of erros) contagem.set(e.disciplina, (contagem.get(e.disciplina) ?? 0) + 1);
    return [...contagem].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
  }, [erros]);
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return erros
      .filter(e => filtro === 'todos' || e.resolvido === (filtro === 'resolvidos'))
      .filter(e => !materia || e.disciplina === materia)
      .filter(e => !termo || [e.assunto, e.topicoTitulo, e.descricao, e.disciplina].some(texto => texto?.toLowerCase().includes(termo)))
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [erros, filtro, materia, busca]);

  if (!editalId) return <SemPlano titulo="Caderno de erros" />;
  const maior = porMateria[0]?.total ?? 1;

  return (
    <div data-tutorial="erros-content" className="text-[17px]">
      <TopoDaTela titulo="Caderno de erros" texto={erros.length ? `${plural(erros.length, 'anotação', 'anotações')}, ${pendentes.length} para refazer.` : 'Guarde o que errou e refaça antes da prova.'}>
        {pendentes.length > 0 && <Button variant="outline" onClick={() => setJanela({ tipo: 'refazer', erros: pendentes })}>Refazer {pendentes.length}</Button>}
        <Button onClick={() => setJanela({ tipo: 'anotar' })}>Anotar um erro</Button>
      </TopoDaTela>

      {erros.length === 0 ? (
        <p className="mt-8 rounded-[12px] bg-muted px-6 py-8 text-muted-foreground">
          {loading ? 'Carregando...' : 'Nada anotado ainda. Errou uma questão? Escreva aqui o motivo e como acertar da próxima vez.'}
        </p>
      ) : (
        <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Anotações" className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <Escolha rotulo="Mostrar" opcoes={FILTROS} valor={filtro} onChange={setFiltro} />
              <div className="flex min-w-0 flex-1 basis-72 flex-wrap gap-3">
                <Input aria-label="Buscar anotação" placeholder="Buscar" leftIcon={<SearchIcon className="h-5 w-5" />} containerClassName="min-w-0 flex-1 basis-32" value={busca} onChange={e => setBusca(e.target.value)} />
                <Select aria-label="Matéria" containerClassName="min-w-0 flex-1 basis-32" value={materia} onChange={e => setMateria(e.target.value)} options={[{ value: '', label: 'Todas as matérias' }, ...porMateria.map(m => ({ value: m.nome, label: m.nome }))]} />
              </div>
            </div>
            {lista.length === 0 ? (
              <p className="mt-5 border-t-2 border-foreground py-6 text-muted-foreground">
                {filtro === 'refazer' && !materia && !busca ? 'Nada para refazer. Tudo resolvido.' : 'Nenhuma anotação com esses filtros.'}
              </p>
            ) : (
              <ul className="mt-5 border-t-2 border-foreground">
                {lista.map(erro => (
                  <li key={erro.id} className="border-b border-border">
                    <button type="button" onClick={() => setJanela({ tipo: 'refazer', erros: [erro] })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1 px-1 py-4 text-left transition-colors hover:bg-muted md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_6rem]">
                      <span className="min-w-0">
                        <b className="block break-words font-semibold leading-snug">{erro.assunto}</b>
                        <span className="block text-base text-muted-foreground">{erro.disciplina}</span>
                      </span>
                      <span className="order-last col-span-2 line-clamp-3 min-w-0 break-words md:order-none md:col-span-1">{erro.descricao}</span>
                      <span className={`text-right font-semibold ${erro.resolvido ? 'text-questoes' : 'text-revisao'}`}>{erro.resolvido ? 'Resolvido' : 'A refazer'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Lista
            titulo="Onde você mais erra"
            periodo="Anotações por matéria"
            vazio=""
            itens={porMateria.map(({ nome, total }) => ({
              materia: nome,
              valor: <b>{total}</b>,
              barra: <Barra valor={(total / maior) * 100} cor="bg-grafico-revisao" className="mt-1.5" />,
            }))}
          />
        </div>
      )}

      <Modal isOpen={!!janela} onClose={() => setJanela(null)} size="md">
        {janela?.tipo === 'anotar' && <JanelaErro erro={janela.erro} onClose={() => setJanela(null)} />}
        {janela?.tipo === 'refazer' && <RefazerErros erros={janela.erros} onEditar={erro => setJanela({ tipo: 'anotar', erro })} onClose={() => setJanela(null)} />}
      </Modal>
    </div>
  );
};

export default CadernoErros;
