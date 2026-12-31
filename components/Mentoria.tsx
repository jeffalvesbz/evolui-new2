import React, { useEffect, useState } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore, type Proposta } from '../stores/useMentoriaStore';
import { useMetasStore } from '../stores/useMetasStore';
import type { Recado } from '../services/mentoriaService';
import { getSaoPauloDateISO } from '../utils/dateUtils';
import { Modal } from './ui/BaseModal';
import { Button } from './ui/Button';

const formatarData = (iso: string) => getSaoPauloDateISO(new Date(iso)).split('-').reverse().slice(0, 2).join('/');

const textoMantidas = (n: number) =>
  n === 1
    ? '1 mudança do mentor fica de fora, porque você já tinha mexido ali.'
    : `${n} mudanças do mentor ficam de fora, porque você já tinha mexido ali.`;

const ItemRecado: React.FC<{ recado: Recado }> = ({ recado }) => (
  <li className="py-3 first:pt-0 last:pb-0">
    <p className="whitespace-pre-line break-words">{recado.texto}</p>
    <p className="mt-1 text-sm text-muted-foreground">{formatarData(recado.criadoEm)}</p>
  </li>
);

/** O que o aluno mudou na semana e nas etapas, que o plano guarda fora da cópia do mentor. */
const useMudancasSuas = (): string[] => {
  const { metas, disciplinas, hoje } = useMetasStore();
  const linha = (n: number, um: string, varias: string) => (n ? [n === 1 ? `1 ${um}` : `${n} ${varias}`] : []);
  const presas = metas.filter(m => m.status === 'pendente' && m.presa && m.data_planejada >= hoje).length;
  const tiradas = metas.filter(m => m.status === 'cancelada' && m.efeitos?.removida).length;
  const comEtapas = disciplinas
    .flatMap(d => [d, ...(d.topicos ?? [])])
    .filter(x => x.ativo === false || x.etapas).length;
  return [
    ...linha(presas, 'atividade deixa de ficar presa no dia que você escolheu', 'atividades deixam de ficar presas nos dias que você escolheu'),
    ...linha(tiradas, 'atividade que você tirou volta', 'atividades que você tirou voltam'),
    ...linha(comEtapas, 'matéria ou assunto volta a ter todas as etapas', 'matérias ou assuntos voltam a ter todas as etapas'),
  ];
};

/** Versão nova do plano e recados não lidos, acima da fila. */
export const AvisosMentor: React.FC = () => {
  const planoId = useEditalStore(state => state.editalAtivo?.id);
  const store = useMentoriaStore();
  const { carregar, aplicar, marcarRecados, ocupado } = store;

  useEffect(() => {
    if (planoId) carregar(planoId);
  }, [planoId, carregar]);

  if (!planoId || store.planoId !== planoId) return null;
  const { proposta } = store;
  const novos = store.mentoria?.recados.filter(r => r.novo) ?? [];
  if (!proposta && novos.length === 0) return null;

  return (
    <div className="space-y-4">
      {novos.length > 0 && (
        <section aria-label="Recados do mentor" className="rounded-md bg-accent px-6 py-5 text-accent-foreground">
          <h2 className="font-bold text-destructive">{novos.length === 1 ? 'Recado do mentor' : 'Recados do mentor'}</h2>
          <ul className="mt-1.5 divide-y divide-marca">{novos.map(r => <ItemRecado key={r.id} recado={r} />)}</ul>
          <button type="button" className="link mt-2 min-h-11" onClick={marcarRecados}>Marcar como lido</button>
        </section>
      )}
      {proposta && (
        <section aria-label="Atualização do plano" className="rounded-md bg-accent px-6 py-5 text-accent-foreground">
          <h2 className="font-bold text-destructive">Seu mentor atualizou o plano</h2>
          {proposta.resumo.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5">{proposta.resumo.map(linha => <li key={linha}>{linha}</li>)}</ul>
          )}
          <p className="mt-2 max-w-prose">
            {proposta.mantidas > 0 ? textoMantidas(proposta.mantidas) : 'O que você já fez ou mudou no plano continua como está.'}
          </p>
          <Button size="sm" className="mt-4" loading={ocupado} onClick={() => aplicar('atualizar')}>
            {proposta.resumo.length ? 'Atualizar meu plano' : 'Entendi'}
          </Button>
        </section>
      )}
    </div>
  );
};

export const RestaurarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { calcular, aplicar, ocupado } = useMentoriaStore();
  const [proposta, setProposta] = useState<Proposta | null>(null);

  useEffect(() => {
    let ativo = true;
    calcular('restaurar').then(p => {
      if (!ativo) return;
      if (p) setProposta(p);
      else onClose();
    });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const suas = useMudancasSuas();
  const igual = proposta?.resumo.length === 0 && suas.length === 0;
  return (
    <>
      <Modal.Header onClose={onClose}><h2 className="text-xl font-bold">Voltar ao plano do mentor</h2></Modal.Header>
      <Modal.Body className="space-y-3">
        {!proposta ? (
          <p role="status" className="text-muted-foreground">Comparando os planos…</p>
        ) : igual ? (
          <p>Seu plano já está igual ao do mentor.</p>
        ) : (
          <>
            <ul className="list-disc space-y-0.5 pl-5">{[...suas, ...proposta.resumo].map(linha => <li key={linha}>{linha}</li>)}</ul>
            <p>
              Você perde o que mudou no plano desta semana em diante.
              Estudos, questões, atividades feitas ou acrescentadas por você e matérias que você criou continuam.
            </p>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose}>{igual ? 'Fechar' : 'Cancelar'}</Button>
        {!igual && (
          <Button disabled={!proposta} loading={ocupado} onClick={async () => { if (await aplicar('restaurar')) onClose(); }}>
            Voltar ao plano do mentor
          </Button>
        )}
      </Modal.Footer>
    </>
  );
};

/** Cartão lateral, só em planos que vieram de um cargo. */
export const CartaoMentor: React.FC = () => {
  const planoId = useEditalStore(state => state.editalAtivo?.id);
  const store = useMentoriaStore();
  const [aberto, setAberto] = useState<'recados' | 'restaurar' | null>(null);
  const mentoria = store.planoId === planoId ? store.mentoria : null;
  if (!mentoria) return null;

  const fechar = () => setAberto(null);
  const acao = 'link block min-h-11 text-left';
  return (
    <section className="border-t-2 border-foreground pt-4">
      <h2 className="text-xl font-bold">Plano do mentor</h2>
      <p className="mt-1 break-words text-muted-foreground">{mentoria.cargo}</p>
      <div className="mt-1">
        {mentoria.recados.length > 0 && (
          <button type="button" className={acao} onClick={() => setAberto('recados')}>Ver recados ({mentoria.recados.length})</button>
        )}
        <button type="button" className={acao} onClick={() => setAberto('restaurar')}>Voltar ao plano do mentor</button>
      </div>
      <Modal isOpen={aberto === 'recados'} onClose={fechar} size="md">
        {aberto === 'recados' && (
          <>
            <Modal.Header onClose={fechar}><h2 className="text-xl font-bold">Recados do mentor</h2></Modal.Header>
            <Modal.Body className="pb-6"><ul className="divide-y divide-border">{mentoria.recados.map(r => <ItemRecado key={r.id} recado={r} />)}</ul></Modal.Body>
          </>
        )}
      </Modal>
      <Modal isOpen={aberto === 'restaurar'} onClose={fechar} size="md">
        {aberto === 'restaurar' && <RestaurarModal onClose={fechar} />}
      </Modal>
    </section>
  );
};
