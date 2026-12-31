import React, { useMemo, useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { getSaoPauloDateISO } from '../../utils/dateUtils';
import { getSegundaISO, minutosPadrao } from '../../utils/metasDiarias';
import { analisarQuestoes } from '../../utils/desempenho';
import { porcentagem } from '../../utils/progressoEtapas';
import { acertosDe, diaDaSessao } from '../../utils/resumos';
import { ACERTO_BAIXO, Numeros, quando, SemPlano, TD, TH, TopoDaTela } from '../estudar/pecas';
import { Card, CardContent, CardHeader, CardTitle } from '../shadcn/card';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import EscolherAssunto from './EscolherAssunto';
import JanelaErro from './JanelaErro';

const inteiro = (valor: string) => (/^\d+$/.test(valor.trim()) ? Number(valor) : NaN);
const VAZIO = { disciplinaId: '', topicoId: '' };

const Formulario: React.FC = () => {
  const ocupadoNoPlano = useMetasStore(state => state.ocupado);
  const [assunto, setAssunto] = useState(VAZIO);
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  const [data, setData] = useState(getSaoPauloDateISO);
  const [minutos, setMinutos] = useState(String(minutosPadrao('questao')));
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [lancado, setLancado] = useState<{ erradas: number; disciplinaId: string; topicoId: string } | null>(null);
  const [anotando, setAnotando] = useState(false);

  const total = inteiro(feitas);
  const certas = inteiro(acertos);
  const valido = total > 0 && certas >= 0 && certas <= total;

  const lancar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (ocupado || ocupadoNoPlano) return;
    const hoje = getSaoPauloDateISO();
    const tempo = inteiro(minutos);
    if (!assunto.topicoId) return setAviso('Escolha a matéria e o assunto.');
    if (!(total > 0)) return setAviso('Informe quantas questões você fez.');
    if (!valido) return setAviso(certas > total ? 'Os acertos não podem passar das questões feitas.' : 'Informe quantas você acertou.');
    if (!data || data > hoje) return setAviso('Escolha hoje ou um dia que já passou.');
    if (!(tempo >= 1 && tempo <= 1440)) return setAviso('Informe o tempo entre 1 e 1440 minutos.');
    setAviso('');
    setOcupado(true);
    const erradas = total - certas;
    const plano = useMetasStore.getState();
    try {
      // Hoje entra também no plano do dia; em outro dia, só no histórico
      if (data === hoje && !plano.erro && plano.studyPlanId === useEditalStore.getState().editalAtivo?.id) {
        const ok = await plano.registrarEstudo({ modalidade: 'questao', minutos: tempo, questoesCertas: certas, questoesErradas: erradas, topico: assunto });
        if (!ok) return;
      } else {
        await useEstudosStore.getState().addSessao({ topico_id: assunto.topicoId, tempo_estudado: tempo * 60, data_estudo: data, questoes_certas: certas, questoes_erradas: erradas });
      }
      setLancado({ erradas, ...assunto });
      setFeitas('');
      setAcertos('');
    } catch {
      // A store já avisou
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Card className="border-transparent bg-muted">
      <CardHeader><CardTitle>Novo lançamento</CardTitle></CardHeader>
      <CardContent>
        <form noValidate onSubmit={lancar} onChange={() => { setAviso(''); setLancado(null); }} className="space-y-4">
          <EscolherAssunto id="lancar" {...assunto} onChange={(disciplinaId, topicoId) => setAssunto({ disciplinaId, topicoId })} className="space-y-4" />
          <div className="grid grid-cols-2 gap-4">
            <Input id="lancar-feitas" label="Questões feitas" type="number" min={1} inputMode="numeric" value={feitas} onChange={e => setFeitas(e.target.value)} />
            <Input id="lancar-acertos" label="Acertos" type="number" min={0} inputMode="numeric" value={acertos} onChange={e => setAcertos(e.target.value)} />
            <Input id="lancar-dia" label="Dia" type="date" max={getSaoPauloDateISO()} value={data} onChange={e => setData(e.target.value)} />
            <Input id="lancar-tempo" label="Tempo (min)" type="number" min={1} max={1440} inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} />
          </div>
          <div aria-live="polite" className="min-h-9">
            {valido ? (
              <p><b className="text-2xl font-extrabold">{porcentagem(certas, total)}%</b> <span className="text-muted-foreground">de acertos, {2 * certas - total} {Math.abs(2 * certas - total) === 1 ? 'ponto líquido' : 'pontos líquidos'}</span></p>
            ) : lancado ? (
              <p>
                Lançado.{' '}
                {lancado.erradas > 0 && <button type="button" className="link min-h-11" onClick={() => setAnotando(true)}>Anotar o que errou</button>}
              </p>
            ) : null}
          </div>
          {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
          <Button type="submit" loading={ocupado}>Lançar</Button>
        </form>
      </CardContent>
      <Modal isOpen={anotando} onClose={() => setAnotando(false)} size="md">
        {anotando && lancado && <JanelaErro inicial={lancado} onClose={() => { setAnotando(false); setLancado(null); }} />}
      </Modal>
    </Card>
  );
};

const LancarQuestoes: React.FC<{ setActiveView: (view: string) => void }> = ({ setActiveView }) => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const hoje = getSaoPauloDateISO();

  const { semana, tudo, ultimos } = useMemo(() => {
    const segunda = getSegundaISO(hoje);
    const assuntos = new Map(disciplinas.flatMap(d => (d.topicos ?? []).map(t => [t.id, { titulo: t.titulo, materia: d.nome }] as const)));
    const ordem = (s: (typeof sessoes)[number]) => `${diaDaSessao(s)}|${s.created_at ?? ''}`;
    return {
      semana: acertosDe(sessoes.filter(s => diaDaSessao(s) >= segunda && diaDaSessao(s) <= hoje)),
      tudo: analisarQuestoes(disciplinas, sessoes, hoje, null).geral,
      ultimos: sessoes
        .filter(s => (s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0) > 0)
        .sort((a, b) => ordem(b).localeCompare(ordem(a)))
        .slice(0, 8)
        .map(s => ({ id: s.id, dia: diaDaSessao(s), certas: s.questoes_certas ?? 0, ...acertosDe([s])!, ...(assuntos.get(s.topico_id) ?? { titulo: 'Sem assunto', materia: 'Outros' }) })),
    };
  }, [disciplinas, sessoes, hoje]);

  if (!editalId) return <SemPlano titulo="Lançar questões" />;
  const numero = (n: number) => n.toLocaleString('pt-BR');

  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Lançar questões" texto="As questões das atividades já entram sozinhas. Aqui você lança o resto." />
      <Numeros
        className="mt-7"
        itens={[
          { valor: numero(semana?.questoes ?? 0), texto: 'questões nesta semana' },
          { valor: semana ? `${semana.porcentagem}%` : '–', texto: 'de acertos nesta semana' },
          { valor: numero(tudo?.questoes ?? 0), texto: 'questões no total' },
          { valor: numero(tudo?.certas ?? 0), texto: 'acertos no total' },
        ]}
      />
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
        <Formulario />
        <section aria-labelledby="ultimos-lancamentos" className="min-w-0">
          <div className="flex items-center justify-between gap-4">
            <h2 id="ultimos-lancamentos" className="text-[22px] font-bold">Últimos lançamentos</h2>
            {ultimos.length > 0 && <button type="button" className="link min-h-11" onClick={() => setActiveView('historico')}>Ver todos</button>}
          </div>
          {ultimos.length === 0 ? <p className="mt-3 text-muted-foreground">Nenhuma questão lançada ainda.</p> : (
            <table className="mt-1 w-full">
              <thead>
                <tr><th className={TH}>Dia</th><th className={TH}>Assunto</th><th className={`${TH} text-right`}>Feitas</th><th className={`${TH} text-right`}>Acertos</th><th className={`${TH} hidden text-right sm:table-cell`}>%</th></tr>
              </thead>
              <tbody>
                {ultimos.map(l => (
                  <tr key={l.id}>
                    <td className={`${TD} whitespace-nowrap`}>{quando(l.dia, hoje)}</td>
                    <td className={`${TD} w-full break-words`}><b className="block font-semibold leading-snug">{l.titulo}</b><span className="text-base text-muted-foreground">{l.materia}</span></td>
                    <td className={`${TD} text-right`}>{l.questoes}</td>
                    <td className={`${TD} text-right`}>{l.certas}</td>
                    <td className={`${TD} hidden text-right font-bold sm:table-cell ${l.porcentagem < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{l.porcentagem}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
};

export default LancarQuestoes;
