import React, { useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useMetasStore } from '../../stores/useMetasStore';
import type { EtapaEstudo } from '../../types';
import { ETAPAS, MAXIMO_REPOSICOES, alternarEtapa, etapasLigadas, lerDias, type Reposicao } from '../../utils/motorCiclo';
import { minutosPadrao } from '../../utils/metasDiarias';
import { formatarMinutos } from '../../utils/planoCargo';
import { plural } from '../estudar/pecas';
import { Card } from '../shadcn/card';
import { Switch } from '../shadcn/switch';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { MateriaModal, temposNoCiclo } from './MateriaModal';
import ModalSimples from './ModalSimples';

const COLUNA: Record<EtapaEstudo, string> = { teoria: 'Teoria', questao: 'Questões', revisao: 'Revisão' };
const GRADE = 'lg:grid-cols-[minmax(0,1fr)_84px_repeat(4,76px)_60px] xl:grid-cols-[minmax(0,1fr)_128px_repeat(4,92px)_72px]';
const emTexto = (dias: number[]) => (dias.length === 1 ? String(dias[0]) : `${dias.slice(0, -1).join(', ')} e ${dias.at(-1)}`);

const DiasModal: React.FC<{ tipo: keyof Reposicao; onClose: () => void }> = ({ tipo, onClose }) => {
  const { reposicao, salvarReposicao, ocupado } = useMetasStore();
  const [texto, setTexto] = useState(reposicao[tipo].join(', '));
  const [erro, setErro] = useState('');
  const salvar = async () => {
    const dias = lerDias(texto);
    if (!dias) return setErro(`Informe até ${MAXIMO_REPOSICOES} números, de 1 a 365.`);
    if (await salvarReposicao({ [tipo]: dias })) onClose();
  };
  return (
    <ModalSimples titulo={tipo === 'questoes' ? 'Dias das questões' : 'Dias das revisões'} onClose={onClose} onEnviar={salvar} onMudar={() => setErro('')} enviar="Salvar" ocupado={ocupado}>
      <Input id="dias-reposicao" label="Dias depois da teoria, separados por vírgula" value={texto} onChange={e => setTexto(e.target.value)} error={erro || undefined} />
      <p className="text-base text-muted-foreground">Vale para os assuntos que você terminar daqui para a frente. O que já está marcado não muda.</p>
    </ModalSimples>
  );
};

const LimiteModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { minutosPorDia, limiteTeoria, salvarRotina, ocupado } = useMetasStore();
  const [limite, setLimite] = useState(String(limiteTeoria ?? ''));
  return (
    <ModalSimples titulo="Teoria por dia" onClose={onClose} onEnviar={async () => { if (await salvarRotina(minutosPorDia!, Number(limite) || null)) onClose(); }} enviar="Salvar" ocupado={ocupado}>
      <Select id="limite-teoria" label="Matérias de teoria no mesmo dia" value={limite} onChange={e => setLimite(e.target.value)}
        options={[{ value: '', label: 'Sem limite' }, ...[1, 2, 3, 4, 5, 6].map(n => ({ value: String(n), label: n === 1 ? '1 matéria' : `Até ${n} matérias` }))]} />
      <p className="text-base text-muted-foreground">Vale para teoria e lei seca. Questões e revisões ficam livres.</p>
    </ModalSimples>
  );
};

/** O que entra no plano, matéria por matéria. */
const Materias: React.FC<{ nova: boolean; onFecharNova: () => void }> = ({ nova, onFecharNova }) => {
  const materias = useDisciplinasStore(state => state.disciplinas).filter(d => !d.is_deck_only);
  const { motorAtivo, ciclo, alterarMateria, ocupado, reposicao, limiteTeoria, minutosPorDia } = useMetasStore();
  const [aberta, setAberta] = useState<string | null>(null);
  const [janela, setJanela] = useState<keyof Reposicao | 'limite' | null>(null);
  const materia = materias.find(m => m.id === aberta) ?? null;
  const fechar = () => { setAberta(null); onFecharNova(); };

  const regras: { titulo: string; texto: string; botao: string; janela: typeof janela }[] = [
    ...(motorAtivo ? [
      { titulo: 'Questões', texto: `${emTexto(reposicao.questoes)} ${reposicao.questoes.at(-1) === 1 ? 'dia' : 'dias'} depois da teoria, ${formatarMinutos(minutosPadrao('questao'))} cada.`, botao: 'Mudar dias', janela: 'questoes' as const },
      { titulo: 'Revisões', texto: `${emTexto(reposicao.revisoes)} ${reposicao.revisoes.at(-1) === 1 ? 'dia' : 'dias'} depois da teoria, ${formatarMinutos(minutosPadrao('revisao'))} cada.`, botao: 'Mudar dias', janela: 'revisoes' as const },
    ] : []),
    ...(minutosPorDia ? [{ titulo: 'Teoria por dia', texto: limiteTeoria ? `No máximo ${plural(limiteTeoria, 'matéria', 'matérias')} de teoria no mesmo dia.` : 'Sem limite de matérias de teoria no mesmo dia.', botao: 'Mudar limite', janela: 'limite' as const }] : []),
  ];

  return (
    <>
      {materias.length === 0 ? (
        <p className="mt-7 max-w-prose">Você ainda não tem matérias. Adicione a primeira e cole os assuntos do edital.</p>
      ) : (
        <div className="mt-7">
          <div aria-hidden="true" className={`hidden border-b-2 border-foreground pb-2 text-[15px] text-muted-foreground lg:grid ${GRADE}`}>
            <span>Matéria</span>
            <span>{ciclo && 'Teoria por vez'}</span>
            {motorAtivo ? [...ETAPAS.map(e => COLUNA[e]), 'No plano'].map(t => <span key={t}>{t}</span>) : <span className="col-span-4" />}
          </div>
          <ul aria-label="Matérias" className="border-t-2 border-foreground lg:border-t-0">
            {materias.map(m => {
              const ligadas = etapasLigadas(m);
              const tempos = temposNoCiclo(m.id, ciclo?.etapas);
              return (
                <li key={m.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-border py-2 lg:gap-x-0 lg:py-0.5 ${GRADE}`}>
                  <span className={`min-w-0 break-words pr-3 text-lg font-semibold lg:text-[17px] ${ligadas.length ? '' : 'text-muted-foreground'}`}>{m.nome}</span>
                  <button type="button" className="link min-h-11 text-right lg:order-last" aria-label={`Ajustar ${m.nome}`} onClick={() => setAberta(m.id)}>Ajustar</button>
                  <span className="col-span-2 text-base text-muted-foreground lg:col-span-1 lg:text-[17px] lg:text-foreground">
                    {tempos.length > 0 ? <>{tempos.map(formatarMinutos).join(' e ')}<span className="lg:sr-only"> de teoria por vez</span></> : ciclo && <span className="text-muted-foreground">fora do ciclo</span>}
                  </span>
                  {motorAtivo && (
                    <span className="col-span-2 mt-1 grid grid-cols-2 sm:grid-cols-4 lg:contents">
                      {ETAPAS.map(etapa => (
                        <span key={etapa} className="flex items-center gap-2 text-base">
                          <Switch aria-label={`${COLUNA[etapa]} em ${m.nome}`} checked={ligadas.includes(etapa)} disabled={ocupado} onCheckedChange={() => alterarMateria(m.id, alternarEtapa(ligadas, etapa))} />
                          <span aria-hidden="true" className="lg:hidden">{COLUNA[etapa]}</span>
                        </span>
                      ))}
                      <span className="flex items-center gap-2 text-base">
                        <Switch aria-label={`${m.nome} no plano`} checked={ligadas.length > 0} disabled={ocupado} onCheckedChange={ativo => alterarMateria(m.id, { ativo })} />
                        <span aria-hidden="true" className="lg:hidden">No plano</span>
                      </span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="mt-7 grid gap-4 md:grid-cols-3">
        {regras.map(r => (
          <Card as="div" key={r.titulo} className="flex flex-col items-start border-transparent bg-muted px-6 py-5">
            <h2 className="text-[19px] font-bold">{r.titulo}</h2>
            <p className="mb-4 mt-1">{r.texto}</p>
            <Button variant="outline" className="mt-auto" aria-label={`${r.botao}: ${r.titulo}`} onClick={() => setJanela(r.janela)}>{r.botao}</Button>
          </Card>
        ))}
      </div>
      <Modal isOpen={nova || !!materia} onClose={fechar} size="md">
        {(nova || materia) && <MateriaModal key={aberta ?? 'nova'} materia={materia} onClose={fechar} />}
      </Modal>
      <Modal isOpen={!!janela} onClose={() => setJanela(null)} size="sm">
        {janela === 'limite' && <LimiteModal onClose={() => setJanela(null)} />}
        {(janela === 'questoes' || janela === 'revisoes') && <DiasModal tipo={janela} onClose={() => setJanela(null)} />}
      </Modal>
    </>
  );
};

export default Materias;
