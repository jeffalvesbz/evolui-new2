import React, { useState } from 'react';
import { useSimulados } from '../hooks/useSimulados';
import { useEditalStore } from '../stores/useEditalStore';
import { useStudyStore } from '../stores/useStudyStore';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import type { SimuladoComNota } from '../utils/desempenho';
import { LinhaDeAcertos } from './estudar/graficos';
import { ACERTO_BAIXO, horas, Numeros, plural, quando, SemPlano, TD, TH, TopoDaTela } from './estudar/pecas';
import { porExtenso } from './plano/datas';
import ModalSimples, { BotaoConfirmar } from './plano/ModalSimples';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './shadcn/card';
import { toast } from './Sonner';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Textarea } from './ui/Textarea';

const inteiro = (valor: string) => (valor.trim() === '' ? 0 : /^\d+$/.test(valor.trim()) ? Number(valor) : NaN);
const pontos = (n: number) => `${n} ${Math.abs(n) === 1 ? 'ponto' : 'pontos'}`;

export const JanelaSimulado: React.FC<{ simulado?: SimuladoComNota; onClose: () => void }> = ({ simulado, onClose }) => {
  const { addSimulation, updateSimulation, deleteSimulation } = useStudyStore();
  const [form, setForm] = useState({
    nome: simulado?.name ?? '',
    certas: String(simulado?.correct ?? ''),
    erradas: String(simulado?.wrong ?? ''),
    brancas: String(simulado?.blank ?? ''),
    horas: simulado ? String(Math.floor(simulado.duration_minutes / 60)) : '',
    minutos: simulado ? String(simulado.duration_minutes % 60) : '',
    data: simulado?.date ?? getSaoPauloDateISO(),
    cebraspe: simulado?.is_cebraspe ?? false,
    notas: simulado?.notes ?? '',
  });
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = (nome: 'nome' | 'certas' | 'erradas' | 'brancas' | 'horas' | 'minutos' | 'data' | 'notas') => ({
    id: `simulado-${nome}`,
    value: form[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [nome]: e.target.value })),
  });

  const executar = async (acao: () => Promise<unknown>, pronto?: string) => {
    setOcupado(true);
    try {
      await acao();
      if (pronto) toast.success(pronto);
      onClose();
    } catch {
      // A store já avisou
      setOcupado(false);
    }
  };
  const salvar = () => {
    const [certas, erradas, brancas, h, min] = [form.certas, form.erradas, form.brancas, form.horas, form.minutos].map(inteiro);
    if (!form.nome.trim()) return setAviso('Dê um nome ao simulado.');
    if ([certas, erradas, brancas, h, min].some(Number.isNaN)) return setAviso('Use só números inteiros.');
    if (certas + erradas + brancas === 0) return setAviso('Informe quantas questões acertou e errou.');
    if (!form.data || form.data > getSaoPauloDateISO()) return setAviso('Escolha hoje ou um dia que já passou.');
    const dados = {
      name: form.nome.trim(), correct: certas, wrong: erradas, blank: brancas, duration_minutes: h * 60 + min,
      date: form.data, is_cebraspe: form.cebraspe, notes: form.notas.trim(),
    };
    return simulado ? executar(() => updateSimulation(simulado.id, dados), 'Simulado salvo.') : executar(() => addSimulation(dados));
  };

  return (
    <ModalSimples
      titulo={simulado ? 'Editar simulado' : 'Registrar simulado'}
      onClose={onClose}
      onEnviar={salvar}
      onMudar={() => setAviso('')}
      enviar="Salvar"
      ocupado={ocupado}
      extra={simulado && <BotaoConfirmar texto="Excluir" confirmar="Toque de novo para excluir" disabled={ocupado} onConfirmar={() => executar(() => deleteSimulation(simulado.id), 'Simulado excluído.')} />}
    >
      <Input label="Nome" placeholder="Ex.: Simulado 6, SEDUC" {...campo('nome')} />
      <div className="grid grid-cols-3 items-end gap-3">
        <Input label="Certas" type="number" min={0} inputMode="numeric" {...campo('certas')} />
        <Input label="Erradas" type="number" min={0} inputMode="numeric" {...campo('erradas')} />
        <Input label="Em branco" type="number" min={0} inputMode="numeric" {...campo('brancas')} />
      </div>
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Input label="Dia" type="date" max={getSaoPauloDateISO()} containerClassName="col-span-2 sm:col-span-1" {...campo('data')} />
        <Input label="Horas" type="number" min={0} inputMode="numeric" {...campo('horas')} />
        <Input label="Minutos" type="number" min={0} inputMode="numeric" {...campo('minutos')} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={form.cebraspe} onChange={e => setForm(f => ({ ...f, cebraspe: e.target.checked }))} className="h-5 w-5 accent-primary" />
        Prova no estilo Cebraspe, uma errada anula uma certa
      </label>
      <Textarea label="Observações (opcional)" rows={2} {...campo('notas')} />
      {aviso && <p role="alert" className="text-destructive">{aviso}</p>}
    </ModalSimples>
  );
};

/** "Sua nota subiu 14 pontos desde outubro." */
const comparar = (simulados: SimuladoComNota[]) => {
  if (simulados.length < 2) return 'Registre cada simulado para ver sua nota subir.';
  const primeiro = simulados[simulados.length - 1];
  const diferenca = simulados[0].nota - primeiro.nota;
  const desde = `desde ${porExtenso(primeiro.date, "d 'de' MMMM")}`;
  return diferenca === 0 ? `Sua nota está igual ${desde}.` : `Sua nota ${diferenca > 0 ? 'subiu' : 'caiu'} ${pontos(Math.abs(diferenca))} ${desde}.`;
};

const Simulados: React.FC = () => {
  const editalId = useEditalStore(state => state.editalAtivo?.id);
  const { simulados, loading } = useSimulados();
  const [janela, setJanela] = useState<{ simulado?: SimuladoComNota } | null>(null);
  const hoje = getSaoPauloDateISO();

  if (!editalId) return <SemPlano titulo="Simulados" />;
  const media = (valores: number[]) => (valores.length ? Math.round(valores.reduce((a, b) => a + b, 0) / valores.length) : 0);
  const comTempo = simulados.map(s => s.duration_minutes).filter(m => m > 0);

  return (
    <div data-tutorial="simulados-content" className="text-[17px]">
      <TopoDaTela titulo="Simulados" texto={comparar(simulados)}>
        <Button onClick={() => setJanela({})}>Registrar simulado</Button>
      </TopoDaTela>

      {simulados.length === 0 ? (
        <p className="mt-8 rounded-[12px] bg-muted px-6 py-8 text-muted-foreground">{loading ? 'Carregando...' : 'Nenhum simulado registrado ainda.'}</p>
      ) : (
        <>
          <Numeros
            className="mt-7"
            itens={[
              { valor: `${simulados[0].nota}%`, texto: 'no último simulado' },
              { valor: `${media(simulados.map(s => s.nota))}%`, texto: 'de média' },
              { valor: String(simulados.length), texto: simulados.length === 1 ? 'simulado feito' : 'simulados feitos' },
              { valor: comTempo.length ? horas(media(comTempo)) : '–', texto: 'de tempo médio' },
            ]}
          />
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <Card className="border-transparent bg-muted">
              <CardHeader><CardTitle>Evolução</CardTitle><CardDescription>{simulados.length > 12 ? 'Acertos nos últimos 12' : 'Acertos em cada simulado'}</CardDescription></CardHeader>
              <CardContent>
                <LinhaDeAcertos
                  pontos={simulados.slice(0, 12).reverse().map(s => ({
                    chave: s.id, rotulo: quando(s.date, hoje), nome: s.name, valor: s.nota, detalhe: `${s.correct} de ${s.total} questões`,
                  }))}
                />
              </CardContent>
            </Card>
            <Card className="border-transparent bg-muted">
              <CardHeader><CardTitle>Nota líquida</CardTitle><CardDescription>Uma errada anula uma certa</CardDescription></CardHeader>
              <CardContent>
                <ul>
                  {simulados.slice(0, 5).map(s => (
                    <li key={s.id} className="flex justify-between gap-4 border-b border-foreground/10 py-3 first:pt-0">
                      <span className="min-w-0 break-words">{s.name}<span className="block text-base text-muted-foreground">{quando(s.date, hoje)}</span></span>
                      <b className="shrink-0">{pontos(s.liquida)}</b>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <h2 className="mt-9 text-[22px] font-bold">Todos os simulados</h2>
          <table className="mt-2 w-full">
            <thead>
              <tr>
                <th className={TH}>Dia</th><th className={TH}>Simulado</th>
                {['Certas', 'Erradas', 'Em branco', 'Líquida', 'Tempo'].map(nome => <th key={nome} className={`${TH} hidden whitespace-nowrap pl-4 text-right md:table-cell`}>{nome}</th>)}
                <th className={`${TH} pl-4 text-right`}>Nota</th>
              </tr>
            </thead>
            <tbody>
              {simulados.map(s => (
                <tr key={s.id}>
                  <td className={`${TD} whitespace-nowrap align-top`}>{quando(s.date, hoje)}</td>
                  <td className={`${TD} w-full break-words`}>
                    <button type="button" className="min-h-6 text-left font-semibold underline-offset-4 hover:underline" onClick={() => setJanela({ simulado: s })}>{s.name}<span className="sr-only">, editar</span></button>
                    {s.is_cebraspe && <span className="block text-base text-muted-foreground">Estilo Cebraspe</span>}
                    {s.notes && <span className="block text-base text-muted-foreground">{s.notes}</span>}
                    <span className="block text-base text-muted-foreground md:hidden">
                      {plural(s.correct, 'certa', 'certas')}, {plural(s.wrong, 'errada', 'erradas')}{s.duration_minutes > 0 && `, ${horas(s.duration_minutes)}`}
                    </span>
                  </td>
                  {[s.correct, s.wrong, s.blank ?? 0, s.liquida, s.duration_minutes ? horas(s.duration_minutes) : '–'].map((valor, i) => (
                    <td key={i} className={`${TD} hidden pl-4 text-right align-top md:table-cell`}>{valor}</td>
                  ))}
                  <td className={`${TD} pl-4 text-right align-top font-bold ${s.nota < ACERTO_BAIXO ? 'text-destructive' : ''}`}>{s.nota}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <Modal isOpen={!!janela} onClose={() => setJanela(null)} size="md">
        {janela && <JanelaSimulado simulado={janela.simulado} onClose={() => setJanela(null)} />}
      </Modal>
    </div>
  );
};

export default Simulados;
