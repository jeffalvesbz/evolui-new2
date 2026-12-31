import React, { useState } from 'react';
import { useMetasStore } from '../../stores/useMetasStore';
import { MAXIMO_REPOSICOES, lerDias, type Reposicao } from '../../utils/motorCiclo';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import ModalSimples from './ModalSimples';

export const emTexto = (dias: number[]) => (dias.length === 1 ? String(dias[0]) : `${dias.slice(0, -1).join(', ')} e ${dias.at(-1)}`);

export const DiasModal: React.FC<{ tipo: keyof Reposicao; onClose: () => void }> = ({ tipo, onClose }) => {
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

export const LimiteModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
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

/** Zera o atraso: o que ficou para trás passa a valer do dia em que está agora. */
export const ReorganizarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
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

export const RecomecarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { recomecar, ocupado } = useMetasStore();
  return (
    <ModalSimples titulo="Recomeçar do zero?" onClose={onClose} onEnviar={async () => { if (await recomecar()) onClose(); }} enviar="Recomeçar" perigo ocupado={ocupado}>
      <p>Todos os assuntos voltam a ficar por estudar, a fila é refeita e o ciclo volta à primeira matéria. As questões e revisões marcadas saem.</p>
      <p>Seu histórico de estudo e de questões continua. As atividades que já tinham dia na semana ficam.</p>
      <p className="font-semibold text-destructive">Não dá para desfazer.</p>
    </ModalSimples>
  );
};
