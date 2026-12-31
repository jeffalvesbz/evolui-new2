import React, { useMemo, useState } from 'react';
import { useSimulados } from '../hooks/useSimulados';
import { useDisciplinasStore } from '../stores/useDisciplinasStore';
import { useEditalStore } from '../stores/useEditalStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import type { SessaoEstudo } from '../types';
import { limparComentariosParaExibicao, mesclarComentariosComMarcadores } from '../utils/cicloSessions';
import { addDaysISO, getSaoPauloDateISO } from '../utils/dateUtils';
import type { SimuladoComNota } from '../utils/desempenho';
import { formatarMinutos } from '../utils/planoCargo';
import { diaDaSessao } from '../utils/resumos';
import { Escolha, horas, plural, SemPlano, TopoDaTela } from './estudar/pecas';
import { SearchIcon } from './icons';
import { porExtenso } from './plano/datas';
import ModalSimples, { BotaoConfirmar } from './plano/ModalSimples';
import EscolherAssunto from './questoes/EscolherAssunto';
import { JanelaSimulado } from './Simulados';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Textarea } from './ui/Textarea';

const DIAS_POR_VEZ = 15;
const PERIODOS = [['7', '7 dias'], ['30', '30 dias'], ['tudo', 'Tudo']] as const;
const TIPOS = [['tudo', 'Tudo'], ['estudos', 'Estudos'], ['simulados', 'Simulados']] as const;

interface Registro {
  id: string;
  dia: string;
  titulo: string;
  materia: string;
  minutos: number;
  detalhe: string;
  comentario: string;
  sessao?: SessaoEstudo;
  simulado?: SimuladoComNota;
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const inteiro = (valor: string) => (valor.trim() === '' ? 0 : /^\d+$/.test(valor.trim()) ? Number(valor) : NaN);
const tituloDoDia = (dia: string, hoje: string) =>
  dia === hoje ? 'Hoje' : dia === addDaysISO(hoje, -1) ? 'Ontem'
    : porExtenso(dia, dia.slice(0, 4) === hoje.slice(0, 4) ? "EEEE, d 'de' MMMM" : "d 'de' MMMM 'de' yyyy").replace(/^./, letra => letra.toUpperCase());

const JanelaEstudo: React.FC<{ sessao: SessaoEstudo; titulo: string; onClose: () => void }> = ({ sessao, titulo, onClose }) => {
  const { updateSessao, removeSessao } = useEstudosStore();
  const materias = useDisciplinasStore(state => state.disciplinas);
  const hoje = getSaoPauloDateISO();
  const minutosDe = Math.round(sessao.tempo_estudado / 60);
  const [assunto, setAssunto] = useState({ topicoId: sessao.topico_id, disciplinaId: materias.find(d => d.topicos.some(t => t.id === sessao.topico_id))?.id ?? '' });
  const [form, setForm] = useState({
    dia: diaDaSessao(sessao), minutos: String(minutosDe), certas: String(sessao.questoes_certas || ''), erradas: String(sessao.questoes_erradas || ''),
    comentario: limparComentariosParaExibicao(sessao.comentarios),
  });
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = (nome: 'dia' | 'minutos' | 'certas' | 'erradas' | 'comentario') => ({
    id: `estudo-${nome}`,
    value: form[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [nome]: e.target.value })),
  });

  const executar = async (acao: () => Promise<boolean>, pronto: string) => {
    setOcupado(true);
    // Se falhar, a store já avisou e a janela continua aberta
    if (await acao()) {
      toast.success(pronto);
      onClose();
    } else setOcupado(false);
  };
  const salvar = () => {
    const [minutos, certas, erradas] = [form.minutos, form.certas, form.erradas].map(inteiro);
    if ([minutos, certas, erradas].some(Number.isNaN)) return setAviso('Use só números inteiros.');
    if (minutos > 1440) return setAviso('Um dia tem 1440 minutos.');
    if (!form.dia || form.dia > hoje) return setAviso('Escolha hoje ou um dia que já passou.');
    if (assunto.disciplinaId && !assunto.topicoId) return setAviso('Escolha o assunto.');
    return executar(() => updateSessao(sessao.id, {
      topico_id: assunto.topicoId,
      // Sem mexer no campo, os segundos do cronômetro ficam como estavam
      tempo_estudado: minutos === minutosDe ? sessao.tempo_estudado : minutos * 60,
      questoes_certas: certas,
      questoes_erradas: erradas,
      comentarios: mesclarComentariosComMarcadores(form.comentario, sessao.comentarios),
      ...(form.dia !== diaDaSessao(sessao) ? { data_estudo: form.dia } : {}),
    }), 'Estudo salvo.');
  };

  return (
    <ModalSimples titulo={titulo} onClose={onClose} onEnviar={salvar} onMudar={() => setAviso('')} enviar="Salvar" ocupado={ocupado}
      extra={<BotaoConfirmar texto="Excluir" confirmar="Toque de novo para excluir" disabled={ocupado} onConfirmar={() => executar(() => removeSessao(sessao.id), 'Estudo excluído.')} />}>
      <EscolherAssunto id="estudo" {...assunto} onChange={(disciplinaId, topicoId) => setAssunto({ disciplinaId, topicoId })} className="grid gap-4 sm:grid-cols-2" />
      <div className="grid grid-cols-2 items-end gap-3">
        <Input label="Dia" type="date" max={hoje} {...campo('dia')} />
        <Input label="Minutos" type="number" min={0} inputMode="numeric" {...campo('minutos')} />
        <Input label="Questões certas" type="number" min={0} inputMode="numeric" {...campo('certas')} />
        <Input label="Questões erradas" type="number" min={0} inputMode="numeric" {...campo('erradas')} />
      </div>
      <Textarea label="Comentário (opcional)" rows={2} {...campo('comentario')} />
      {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
    </ModalSimples>
  );
};

/** Tudo o que já foi registrado, dia por dia. */
const HistoricoPage: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const { sessoes, loading } = useEstudosStore();
  const { simulados } = useSimulados();
  const [busca, setBusca] = useState('');
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number][0]>('30');
  const [tipo, setTipo] = useState<(typeof TIPOS)[number][0]>('tudo');
  const [limite, setLimite] = useState(DIAS_POR_VEZ);
  const [aberto, setAberto] = useState<Registro | null>(null);
  const hoje = getSaoPauloDateISO();

  const registros = useMemo<Registro[]>(() => {
    const assuntos = new Map(disciplinas.flatMap(d => d.topicos.map(t => [t.id, { titulo: t.titulo, materia: d.nome }] as const)));
    return [
      ...sessoes.map(s => {
        const assunto = assuntos.get(s.topico_id);
        const certas = s.questoes_certas ?? 0;
        const total = certas + (s.questoes_erradas ?? 0);
        return {
          id: s.id, dia: diaDaSessao(s), titulo: assunto?.titulo ?? 'Assunto excluído', materia: assunto?.materia ?? '', minutos: Math.round((s.tempo_estudado ?? 0) / 60),
          detalhe: total ? `${certas} de ${plural(total, 'questão certa', 'questões certas')}` : '', comentario: limparComentariosParaExibicao(s.comentarios), sessao: s,
        };
      }),
      ...simulados.map(s => ({
        id: s.id, dia: s.date.slice(0, 10), titulo: s.name, materia: 'Simulado', minutos: s.duration_minutes, detalhe: `${s.correct} de ${plural(s.total, 'questão certa', 'questões certas')}`, comentario: s.notes ?? '', simulado: s,
      })),
    ];
  }, [sessoes, simulados, disciplinas]);

  const dias = useMemo(() => {
    const inicio = periodo === 'tudo' ? '' : addDaysISO(hoje, 1 - Number(periodo));
    const procura = semAcento(busca.trim());
    const grupos = new Map<string, Registro[]>();
    for (const r of registros) {
      if (r.dia < inicio || (tipo !== 'tudo' && (tipo === 'simulados') !== !!r.simulado)) continue;
      if (procura && !semAcento(`${r.titulo} ${r.materia} ${r.comentario}`).includes(procura)) continue;
      grupos.set(r.dia, [...(grupos.get(r.dia) ?? []), r]);
    }
    return [...grupos].sort(([a], [b]) => b.localeCompare(a))
      .map(([dia, itens]) => ({ dia, itens: itens.sort((a, b) => (b.sessao?.created_at ?? '').localeCompare(a.sessao?.created_at ?? '')), minutos: itens.reduce((soma, r) => soma + r.minutos, 0) }));
  }, [registros, periodo, tipo, busca, hoje]);

  if (!editalId) return <SemPlano titulo="Histórico" />;
  const total = dias.reduce((soma, d) => soma + d.itens.length, 0);
  const filtrar = <T,>(mudar: (valor: T) => void) => (valor: T) => { mudar(valor); setLimite(DIAS_POR_VEZ); };

  return (
    <div data-tutorial="historico-content" className="text-[17px]">
      <TopoDaTela titulo="Histórico" texto={total ? `${plural(total, 'registro', 'registros')}, ${horas(dias.reduce((soma, d) => soma + d.minutos, 0))} em ${plural(dias.length, 'dia', 'dias')}.` : 'Tudo o que você já estudou, dia por dia.'} />
      <Input aria-label="Buscar no histórico" placeholder="Buscar assunto, matéria ou comentário" leftIcon={<SearchIcon className="h-5 w-5" />} containerClassName="mt-6 max-w-xl" value={busca} onChange={e => filtrar(setBusca)(e.target.value)} />
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        <Escolha rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={filtrar(setPeriodo)} />
        <Escolha rotulo="Mostrar" opcoes={TIPOS} valor={tipo} onChange={filtrar(setTipo)} />
      </div>

      {total === 0 ? (
        <p className="mt-7 rounded-[12px] bg-muted px-6 py-8">
          {loading && !registros.length ? 'Carregando...' : registros.length ? 'Nada encontrado. Mude a busca ou o período.' : 'Seus estudos e simulados aparecem aqui.'}
        </p>
      ) : dias.slice(0, limite).map(({ dia, itens, minutos }) => (
        <section key={dia} aria-label={tituloDoDia(dia, hoje)} className="mt-8">
          <h2 className="flex items-baseline justify-between gap-4 border-b-2 border-foreground pb-2 text-xl font-bold">
            {tituloDoDia(dia, hoje)}<span className="shrink-0 text-[17px]">{minutos ? formatarMinutos(minutos) : '–'}</span>
          </h2>
          <ul>
            {itens.map(r => (
              <li key={r.id} className="flex items-start gap-4 border-b border-border py-3">
                <span className="min-w-0 flex-1">
                  <b className="block break-words font-semibold leading-snug">{r.titulo}</b>
                  <span className="flex flex-wrap gap-x-4 text-base text-muted-foreground">
                    {r.materia && <span>{r.materia}</span>}{r.detalhe && <span>{r.detalhe}</span>}
                  </span>
                  {r.comentario && <span className="mt-1 block max-w-prose whitespace-pre-line break-words text-base">{r.comentario}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold">{r.minutos ? formatarMinutos(r.minutos) : '–'}</span>
                  <button type="button" className="link min-h-11" aria-label={`Editar ${r.titulo}`} onClick={() => setAberto(r)}>Editar</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {dias.length > limite && <Button variant="outline" className="mt-6" onClick={() => setLimite(limite + DIAS_POR_VEZ)}>Mostrar dias anteriores</Button>}

      <Modal isOpen={!!aberto} onClose={() => setAberto(null)} size="md">
        {aberto?.sessao && <JanelaEstudo key={aberto.id} sessao={aberto.sessao} titulo="Editar estudo" onClose={() => setAberto(null)} />}
        {aberto?.simulado && <JanelaSimulado key={aberto.id} simulado={aberto.simulado} onClose={() => setAberto(null)} />}
      </Modal>
    </div>
  );
};

export default HistoricoPage;
