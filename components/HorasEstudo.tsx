import React, { useEffect, useMemo, useState } from 'react';
import { useSimulados } from '../hooks/useSimulados';
import { getTiposDasSessoes } from '../services/metasService';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import {
  juntarRegistros, melhorSequencia, somarMinutos, somarTipos, tempoPorIntervalo, tempoPorMateria, type Intervalo, type Registro,
} from '../utils/desempenho';
import { getSegundaISO } from '../utils/metasDiarias';
import { diasSeguidos, type TipoDeEstudo } from '../utils/resumos';
import { Barra, ColunasDeTempo, Lista, MapaDeDias, TempoPorMateria, type Coluna } from './estudar/graficos';
import { Escolha, horas, Numeros, plural, SemPlano, TopoDaTela } from './estudar/pecas';
import { nomeDoDia, porExtenso } from './plano/datas';
import PremiumFeatureWrapper from './PremiumFeatureWrapper';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './shadcn/card';

const INTERVALOS = [['dia', 'Dias'], ['semana', 'Semanas'], ['mes', 'Meses']] as const;
const TITULO_DO_INTERVALO: Record<Intervalo, string> = { dia: 'Últimos 30 dias', semana: 'Últimas 12 semanas', mes: 'Últimos 12 meses' };
const PERIODOS = [['semana', 'Esta semana'], ['30', '30 dias'], ['tudo', 'Tudo']] as const;
type Periodo = (typeof PERIODOS)[number][0];

const TIPOS = [
  ['teoria', 'Teoria', 'bg-grafico-teoria'], ['questoes', 'Questões', 'bg-grafico-questoes'],
  ['revisao', 'Revisão', 'bg-grafico-revisao'], ['outro', 'Fora do plano', 'bg-grafico-outro'],
] as const;

const colunas = (registros: Registro[], hoje: string, intervalo: Intervalo): Coluna[] =>
  tempoPorIntervalo(registros, hoje, intervalo).map(({ inicio, tipos }, i, todos) => ({
    chave: inicio,
    tipos,
    // Um nome sim, dois não, contando de hoje para trás
    rotulo: intervalo === 'mes' ? porExtenso(inicio, 'MMM').slice(0, 3)
      : (todos.length - 1 - i) % (intervalo === 'dia' ? 7 : 3) === 0 ? porExtenso(inicio, 'd/M') : '',
    nome: intervalo === 'dia' ? `${nomeDoDia(inicio)}, ${porExtenso(inicio)}`
      : intervalo === 'semana' ? `Semana de ${porExtenso(inicio)}`
      : porExtenso(inicio, "MMMM 'de' yyyy").replace(/^./, c => c.toUpperCase()),
  }));

const PARTES_DO_DIA = [
  { nome: 'Madrugada', horario: 'até as 6h', de: 0, ate: 6 },
  { nome: 'Manhã', horario: 'das 6h às 12h', de: 6, ate: 12 },
  { nome: 'Tarde', horario: 'das 12h às 18h', de: 12, ate: 18 },
  { nome: 'Noite', horario: 'depois das 18h', de: 18, ate: 24 },
];

/** Em que parte do dia a pessoa estuda, pela hora em que cada estudo foi registrado. */
const Horario: React.FC<{ registros: Registro[] }> = ({ registros }) => {
  const comHora = registros.filter(r => r.hora !== null);
  const partes = PARTES_DO_DIA.map(p => ({ ...p, minutos: somarMinutos(comHora.filter(r => r.hora! >= p.de && r.hora! < p.ate)) }));
  const maior = Math.max(1, ...partes.map(p => p.minutos));
  return (
    <Card className="border-transparent bg-muted">
      <CardHeader><CardTitle>Horário de estudo</CardTitle><CardDescription>Pela hora em que você registrou</CardDescription></CardHeader>
      <CardContent>
        {comHora.length === 0 ? <p className="text-muted-foreground">Sem horário registrado nesse período.</p> : (
          <ul className="space-y-3.5">
            {partes.map(({ nome, horario, minutos }) => (
              <li key={nome}>
                <p className="flex justify-between gap-3"><span><span className="font-semibold">{nome}</span> <span className="text-[15px] text-muted-foreground">{horario}</span></span><b>{horas(minutos)}</b></p>
                <Barra valor={(minutos / maior) * 100} cor="bg-foreground/60" className="mt-1.5" />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

const HorasEstudo: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const bloqueado = useSubscriptionStore(state => state.planType === 'free');
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const { simulados } = useSimulados();
  const [tipos, setTipos] = useState<Map<string, TipoDeEstudo>>(new Map());
  const [falhou, setFalhou] = useState(false);
  const [intervalo, setIntervalo] = useState<Intervalo>('semana');
  const [periodo, setPeriodo] = useState<Periodo>('30');
  const hoje = getSaoPauloDateISO();

  useEffect(() => {
    if (!editalId) return;
    let ativo = true;
    setFalhou(false);
    getTiposDasSessoes(editalId)
      .then(dados => ativo && setTipos(dados))
      .catch(erro => {
        console.error('Falha ao carregar o tipo de cada estudo:', erro);
        if (ativo) setFalhou(true);
      });
    return () => { ativo = false; };
  }, [editalId, sessoes.length]);

  const registros = useMemo(() => juntarRegistros(disciplinas, sessoes, simulados, tipos, hoje), [disciplinas, sessoes, simulados, tipos, hoje]);
  const segunda = getSegundaISO(hoje);
  const porDia = useMemo(() => {
    const dias = new Map<string, number>();
    for (const r of registros) dias.set(r.dia, (dias.get(r.dia) ?? 0) + r.minutos);
    return dias;
  }, [registros]);
  const inicio = periodo === 'semana' ? segunda : periodo === '30' ? addDaysISO(hoje, -29) : '';
  const doPeriodo = useMemo(() => registros.filter(r => r.dia >= inicio), [registros, inicio]);

  if (!editalId) return <SemPlano titulo="Horas de estudo" />;
  if (registros.length === 0) return <TopoDaTela titulo="Horas de estudo" texto="Seu tempo aparece aqui depois do primeiro estudo registrado." />;

  const total = somarMinutos(registros);
  const entre = (de: string, ate: string) => somarMinutos(registros.filter(r => r.dia >= de && r.dia < ate));
  const seguidos = diasSeguidos([...porDia.keys()].map(dia => ({ data_estudo: dia }) as Parameters<typeof diasSeguidos>[0][number]), hoje);
  const melhor = melhorSequencia(porDia.keys());
  const somaDosTipos = somarTipos(doPeriodo);
  const maiorTipo = Math.max(1, ...Object.values(somaDosTipos));

  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Horas de estudo" texto={`${horas(total)} em ${plural(porDia.size, 'dia', 'dias')}${simulados.length ? ', contando os simulados' : ''}.`} />
      <Numeros
        className="mt-7"
        itens={[
          { valor: horas(entre(segunda, addDaysISO(segunda, 7))), texto: 'nesta semana' },
          { valor: horas(entre(addDaysISO(segunda, -7), segunda)), texto: 'na semana passada' },
          { valor: horas(total / porDia.size), texto: 'por dia de estudo' },
          { valor: plural(seguidos, 'dia', 'dias'), texto: seguidos >= melhor ? 'seguidos, seu melhor até hoje' : `seguidos, o seu melhor é ${melhor}` },
        ]}
      />
      {falhou && <p role="status" className="mt-5 rounded-[12px] bg-muted px-5 py-3">Não foi possível separar o tempo por tipo de estudo. As horas estão certas.</p>}
      <PremiumFeatureWrapper isLocked={bloqueado} requiredPlan="pro" feature="Veja para onde vai o seu tempo de estudo">
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Card className="border-transparent bg-muted">
            <CardHeader className="sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div><CardTitle>Tempo de estudo</CardTitle><CardDescription>{TITULO_DO_INTERVALO[intervalo]}</CardDescription></div>
              <Escolha rotulo="Agrupar por" className="mt-2 sm:mt-0" opcoes={INTERVALOS} valor={intervalo} onChange={setIntervalo} />
            </CardHeader>
            <CardContent><ColunasDeTempo key={intervalo} itens={colunas(registros, hoje, intervalo)} /></CardContent>
          </Card>
          <Card className="border-transparent bg-muted">
            <CardHeader><CardTitle>Dias de estudo</CardTitle><CardDescription>Últimos seis meses</CardDescription></CardHeader>
            <CardContent><MapaDeDias minutosPorDia={porDia} hoje={hoje} /></CardContent>
          </Card>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[26px] font-bold tracking-[-0.01em]">Para onde foi o tempo</h2>
          <Escolha rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} />
        </div>
        <div className="mt-5 grid items-start gap-6 xl:grid-cols-3">
          <TempoPorMateria itens={tempoPorMateria(doPeriodo)} periodo="Dividido por tipo de estudo" vazio="Nada registrado nesse período." />
          <Lista
            titulo="Tempo por tipo"
            periodo="Teoria, questões e revisão"
            vazio="Nada registrado nesse período."
            itens={doPeriodo.length === 0 ? [] : TIPOS.filter(([tipo]) => tipo !== 'outro' || somaDosTipos.outro > 0).map(([tipo, nome, cor]) => ({
              materia: nome, valor: <b>{horas(somaDosTipos[tipo])}</b>, barra: <Barra valor={(somaDosTipos[tipo] / maiorTipo) * 100} cor={cor} className="mt-1.5" />,
            }))}
          />
          <Horario registros={doPeriodo} />
        </div>
      </PremiumFeatureWrapper>
    </div>
  );
};

export default HorasEstudo;
