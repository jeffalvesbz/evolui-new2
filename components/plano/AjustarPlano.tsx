import React, { useMemo, useState } from 'react';
import { useDisciplinasStore } from '../../stores/useDisciplinasStore';
import { useEditalStore } from '../../stores/useEditalStore';
import { useEstudosStore } from '../../stores/useEstudosStore';
import { useMentoriaStore } from '../../stores/useMentoriaStore';
import { useMetasStore } from '../../stores/useMetasStore';
import { useModalStore } from '../../stores/useModalStore';
import { addDaysISO } from '../../utils/dateUtils';
import { DIAS, diasEntre } from '../../utils/metasDiarias';
import { ordenarAssuntos } from '../../utils/motorCiclo';
import { formatarMinutos } from '../../utils/planoCargo';
import { simularTermino } from '../../utils/previsao';
import { plural } from '../estudar/pecas';
import { BookOpenIcon, CalendarDaysIcon, CheckIcon, MessageCircleIcon, PauseIcon, RefreshCwIcon, RepeatIcon, TargetIcon, XIcon, type IconProps } from '../icons';
import { RestaurarModal } from '../Mentoria';
import { DIA_LABEL, PausarModal } from '../ModaisPlano';
import { Card } from '../shadcn/card';
import { toast } from '../Sonner';
import { Modal } from '../ui/BaseModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { porExtenso } from './datas';
import ModalSimples from './ModalSimples';

type Janela = 'reorganizar' | 'estudados' | 'rever' | 'prova' | 'simular' | 'pausar' | 'mentor' | 'recomecar';

const useProva = () => useEditalStore(state => (state.editalAtivo?.data_alvo ?? '').split('T')[0]);
const dataLonga = (iso: string, hoje: string) => porExtenso(iso, iso.slice(0, 4) === hoje.slice(0, 4) ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy");

const ReorganizarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { metas, hoje, reorganizar, ocupado } = useMetasStore();
  const pendentes = metas.filter(m => m.status === 'pendente');
  const atrasadas = pendentes.filter(m => m.data_original < hoje).length;
  const presas = pendentes.filter(m => m.presa).length;
  if (atrasadas === 0) {
    return <ModalSimples titulo="Nada atrasado" onClose={onClose}><p>Seu plano está em dia.</p></ModalSimples>;
  }
  return (
    <ModalSimples titulo="Reorganizar o que atrasou" onClose={onClose} onEnviar={async () => { if (await reorganizar()) onClose(); }} enviar="Reorganizar" ocupado={ocupado}>
      <p>{atrasadas === 1 ? '1 atividade ficou para trás' : `${atrasadas} atividades ficaram para trás`} e já {atrasadas === 1 ? 'foi' : 'foram'} para os próximos dias com espaço.</p>
      <p>Ao reorganizar, {atrasadas === 1 ? 'ela deixa' : 'elas deixam'} de contar como atraso e {atrasadas === 1 ? 'vale' : 'valem'} a partir do novo dia. Nada é apagado.</p>
      {presas > 0 && <p className="text-muted-foreground">O que você prendeu em um dia também se solta, para abrir espaço.</p>}
    </ModalSimples>
  );
};

/** Marcar o que já estudei e Rever um assunto: a mesma escolha, em sentidos opostos. */
const AssuntosModal: React.FC<{ rever: boolean; onClose: () => void }> = ({ rever, onClose }) => {
  const { marcarEstudados, reverAssuntos, ocupado } = useMetasStore();
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const materias = useMemo(
    () => disciplinas
      .filter(d => !d.is_deck_only)
      .map(d => ({ id: d.id, nome: d.nome, topicos: ordenarAssuntos(d.topicos).filter(t => t.concluido === rever) }))
      .filter(d => d.topicos.length > 0),
    [disciplinas, rever]
  );
  const [materiaId, setMateriaId] = useState('');
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set());
  const titulo = rever ? 'Rever um assunto' : 'Marcar o que já estudei';
  const materia = materias.find(m => m.id === materiaId) ?? materias[0];
  if (!materia) {
    return <ModalSimples titulo={titulo} onClose={onClose}><p>{rever ? 'Você ainda não terminou nenhum assunto.' : 'Não há assunto por estudar.'}</p></ModalSimples>;
  }
  const todos = materia.topicos.every(t => escolhidos.has(t.id));
  const alternar = (ids: string[], marcar: boolean) =>
    setEscolhidos(atual => {
      const novo = new Set(atual);
      ids.forEach(id => (marcar ? novo.add(id) : novo.delete(id)));
      return novo;
    });
  const salvar = async () => {
    const ids = [...escolhidos];
    if (!(await (rever ? reverAssuntos(ids, true) : marcarEstudados(ids)))) return;
    toast.success(rever ? 'De volta ao seu plano.' : 'Assuntos marcados.');
    onClose();
  };
  return (
    <ModalSimples titulo={titulo} onClose={onClose} onEnviar={salvar} enviar={`${rever ? 'Rever' : 'Marcar'}${escolhidos.size ? ` ${escolhidos.size}` : ''}`} desativado={escolhidos.size === 0} ocupado={ocupado}>
      <p className="text-muted-foreground">
        {rever ? 'O assunto volta para a sua fila de estudo. O que você já registrou continua.' : 'O estudo destes assuntos sai da fila. Questões e revisões já marcadas ficam.'}
      </p>
      <Select id="assuntos-materia" label="Matéria" value={materia.id} onChange={e => setMateriaId(e.target.value)} options={materias.map(m => ({ value: m.id, label: `${m.nome} (${m.topicos.length})` }))} />
      <ul className="border-t-2 border-foreground">
        {materia.topicos.length > 1 && (
          <li className="border-b border-border">
            <label className="flex min-h-12 cursor-pointer items-center gap-4 font-semibold">
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-primary" checked={todos} onChange={() => alternar(materia.topicos.map(t => t.id), !todos)} />
              Todos
            </label>
          </li>
        )}
        {materia.topicos.map(t => (
          <li key={t.id} className="border-b border-border">
            <label className="flex min-h-12 cursor-pointer items-center gap-4 py-2">
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-primary" checked={escolhidos.has(t.id)} onChange={() => alternar([t.id], !escolhidos.has(t.id))} />
              <span className="min-w-0 break-words">{t.titulo}</span>
            </label>
          </li>
        ))}
      </ul>
    </ModalSimples>
  );
};

const ProvaModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { editalAtivo, updateEdital } = useEditalStore();
  const [data, setData] = useState(useProva());
  const [ocupado, setOcupado] = useState(false);
  const salvar = async () => {
    setOcupado(true);
    try {
      await updateEdital(editalAtivo!.id, { data_alvo: data });
      onClose();
    } catch (error) {
      console.error('Erro ao atualizar data da prova:', error);
      toast.error('Não foi possível salvar a data da prova.');
      setOcupado(false);
    }
  };
  return (
    <ModalSimples titulo="Data da prova" onClose={onClose} onEnviar={salvar} enviar="Salvar" desativado={!data} ocupado={ocupado}>
      <Input id="data-prova" label="Dia da prova" type="date" value={data} onChange={e => setData(e.target.value)} />
    </ModalSimples>
  );
};

const SimularModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { metas, minutosPorDia, limiteTeoria, pausas, hoje, salvarRotina, ocupado } = useMetasStore();
  const disciplinas = useDisciplinasStore(state => state.disciplinas);
  const sessoes = useEstudosStore(state => state.sessoes);
  const prova = useProva();
  const [alvo, setAlvo] = useState(prova > addDaysISO(hoje, 1) ? addDaysISO(prova, -1) : addDaysISO(hoje, 90));
  const simulacao = useMemo(
    () => (alvo > hoje ? simularTermino({ disciplinas, sessoes, metas, minutosPorDia, prova: null, hoje, pausas }, alvo) : null),
    [disciplinas, sessoes, metas, minutosPorDia, hoje, pausas, alvo]
  );
  const aplicavel = !!simulacao && !simulacao.jaBasta && !simulacao.impossivel;
  const aplicar = async () => {
    if (await salvarRotina(simulacao!.minutosPorDia, limiteTeoria)) {
      toast.success('Horas atualizadas.');
      onClose();
    }
  };
  return (
    <ModalSimples titulo="Terminar até uma data" onClose={onClose} onEnviar={aplicar} enviar={aplicavel ? 'Usar estas horas' : undefined} ocupado={ocupado}>
      <Input id="simular-data" label="Terminar até" type="date" min={addDaysISO(hoje, 1)} value={alvo} onChange={e => setAlvo(e.target.value)} />
      <div aria-live="polite" className="space-y-3">
        {!simulacao ? (
          <p>{alvo <= hoje ? 'Escolha um dia depois de hoje.' : 'Defina suas horas por dia e cadastre os assuntos para simular.'}</p>
        ) : simulacao.jaBasta ? (
          <p>Suas horas de hoje já bastam. Cumprindo o plano, você termina em {dataLonga(simulacao.termino, hoje)}.</p>
        ) : simulacao.impossivel ? (
          <p>Não dá até essa data, nem com 12h por dia. O mais cedo seria {dataLonga(simulacao.termino, hoje)}. Para terminar antes, tire do plano os assuntos menos cobrados.</p>
        ) : (
          <>
            <p>Com estas horas, você termina em {dataLonga(simulacao.termino, hoje)}.{simulacao.usaFolgas && ' Foi preciso usar os dias de folga.'}</p>
            <ul className="border-t-2 border-foreground">
              {DIAS.map(dia => {
                const antes = minutosPorDia?.[dia] || 0;
                const depois = simulacao.minutosPorDia[dia] || 0;
                return (
                  <li key={dia} className="flex justify-between border-b border-border py-2">
                    <span>{DIA_LABEL[dia]}</span>
                    <span>
                      {antes !== depois && <span className="mr-3 text-muted-foreground line-through">{antes ? formatarMinutos(antes) : 'Folga'}</span>}
                      <span className="font-semibold">{depois ? formatarMinutos(depois) : 'Folga'}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-base text-muted-foreground">Nada muda até você confirmar.</p>
          </>
        )}
      </div>
    </ModalSimples>
  );
};

const RecomecarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { recomecar, ocupado } = useMetasStore();
  return (
    <ModalSimples titulo="Recomeçar do zero?" onClose={onClose} onEnviar={async () => { if (await recomecar()) onClose(); }} enviar="Recomeçar" perigo ocupado={ocupado}>
      <p>Todos os assuntos voltam a ficar por estudar, a fila é refeita e o ciclo volta à primeira matéria. As questões e revisões marcadas saem.</p>
      <p>Seu histórico de estudo e de questões continua. As atividades que já tinham dia na semana ficam.</p>
      <p className="font-semibold text-destructive">Não dá para desfazer.</p>
    </ModalSimples>
  );
};

interface Ajuste {
  titulo: string;
  texto: string;
  botao: string;
  Icone: React.FC<IconProps>;
  abrir: () => void;
}

/** Tudo que muda o plano, em três grupos. */
const AjustarPlano: React.FC = () => {
  const { hoje, pausas, metas } = useMetasStore();
  const temMentor = useMentoriaStore(state => !!state.mentoria && state.planoId === useEditalStore.getState().editalAtivo?.id);
  const abrirConvite = useModalStore(state => state.openConviteModal);
  const prova = useProva();
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const pausa = pausas.find(p => !p.fim || p.fim > hoje);
  const atrasadas = metas.filter(m => m.status === 'pendente' && m.data_original < hoje).length;

  const grupos: { titulo: string; itens: Ajuste[] }[] = [
    {
      titulo: 'Fiquei para trás',
      itens: [
        { titulo: 'Reorganizar o que atrasou', texto: atrasadas ? `Você tem ${plural(atrasadas, 'atividade atrasada', 'atividades atrasadas')}. Elas vão para os próximos dias com espaço.` : 'Nada atrasado agora. Quando atrasar, dá para espalhar pelos próximos dias.', botao: 'Reorganizar', Icone: RefreshCwIcon, abrir: () => setJanela('reorganizar') },
        { titulo: 'Marcar o que já estudei', texto: 'Tira a teoria da fila e mantém questões e revisões.', botao: 'Marcar assuntos', Icone: CheckIcon, abrir: () => setJanela('estudados') },
        { titulo: 'Rever um assunto', texto: 'Traz de volta um assunto que você já encerrou.', botao: 'Escolher', Icone: BookOpenIcon, abrir: () => setJanela('rever') },
      ],
    },
    {
      titulo: 'Datas',
      itens: [
        { titulo: 'Data da prova', texto: !prova ? 'Sem data ainda.' : prova > hoje ? `${porExtenso(prova, "d 'de' MMMM 'de' yyyy")}. ${diasEntre(hoje, prova) === 1 ? 'Falta 1 dia' : `Faltam ${diasEntre(hoje, prova)} dias`}.` : `${porExtenso(prova, "d 'de' MMMM 'de' yyyy")}.`, botao: 'Mudar data', Icone: CalendarDaysIcon, abrir: () => setJanela('prova') },
        { titulo: 'Terminar em uma data', texto: 'Mostra quantas horas por dia você precisa.', botao: 'Simular', Icone: TargetIcon, abrir: () => setJanela('simular') },
        { titulo: 'Pausar o plano', texto: pausa ? (pausa.inicio > hoje ? `Pausa marcada para ${porExtenso(pausa.inicio)}.` : `Pausado desde ${porExtenso(pausa.inicio)}.`) : 'Férias ou viagem: nenhum estudo cai nesses dias.', botao: pausa ? 'Ver a pausa' : 'Pausar', Icone: PauseIcon, abrir: () => setJanela('pausar') },
      ],
    },
    {
      titulo: 'O plano',
      itens: [
        { titulo: 'Trocar de cargo', texto: 'Entre com o código de outro cargo. O plano atual continua guardado.', botao: 'Trocar', Icone: RepeatIcon, abrir: abrirConvite },
        ...(temMentor ? [{ titulo: 'Voltar ao plano do mentor', texto: 'Desfaz as mudanças que você fez no plano dele.', botao: 'Ver mudanças', Icone: MessageCircleIcon, abrir: () => setJanela('mentor') }] : []),
        { titulo: 'Recomeçar do zero', texto: 'Apaga o andamento e volta ao primeiro assunto. Seu histórico fica.', botao: 'Recomeçar', Icone: XIcon, abrir: () => setJanela('recomecar') },
      ],
    },
  ];

  return (
    <>
      {grupos.map(grupo => (
        <section key={grupo.titulo} aria-label={grupo.titulo} className="mt-8">
          <h2 className="mb-3 text-[22px] font-bold">{grupo.titulo}</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {grupo.itens.map(({ titulo, texto, botao, Icone, abrir }) => (
              <Card as="div" key={titulo} className="flex flex-col items-start px-6 py-5">
                <Icone className="mb-3 h-6 w-6 text-primary" />
                <h3 className="text-[19px] font-bold leading-snug">{titulo}</h3>
                <p className="mb-4 mt-1 text-muted-foreground">{texto}</p>
                <Button variant="outline" className="mt-auto" aria-label={`${botao}: ${titulo}`} onClick={abrir}>{botao}</Button>
              </Card>
            ))}
          </div>
        </section>
      ))}
      <Modal isOpen={!!janela} onClose={fechar} size={janela === 'recomecar' || janela === 'prova' ? 'sm' : 'md'}>
        {janela === 'reorganizar' && <ReorganizarModal onClose={fechar} />}
        {(janela === 'estudados' || janela === 'rever') && <AssuntosModal rever={janela === 'rever'} onClose={fechar} />}
        {janela === 'simular' && <SimularModal onClose={fechar} />}
        {janela === 'prova' && <ProvaModal onClose={fechar} />}
        {janela === 'pausar' && <PausarModal onClose={fechar} />}
        {janela === 'mentor' && <RestaurarModal onClose={fechar} />}
        {janela === 'recomecar' && <RecomecarModal onClose={fechar} />}
      </Modal>
    </>
  );
};

export default AjustarPlano;
