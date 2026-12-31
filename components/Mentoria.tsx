import React, { useEffect, useState } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { useMentoriaStore, type Proposta } from '../stores/useMentoriaStore';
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
    <div className="mb-6 space-y-3">
      {novos.length > 0 && (
        <section aria-label="Recados do mentor" className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">{novos.length === 1 ? 'Recado do mentor' : 'Recados do mentor'}</h2>
          <ul className="mt-3 divide-y divide-border">{novos.map(r => <ItemRecado key={r.id} recado={r} />)}</ul>
          <Button size="sm" variant="outline" className="mt-4" onClick={marcarRecados}>Marcar como lido</Button>
        </section>
      )}
      {proposta && (
        <section aria-label="Atualização do plano" className="rounded-2xl bg-accent p-5 text-accent-foreground">
          <h2 className="text-lg font-semibold">Seu mentor atualizou o plano</h2>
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

const RestaurarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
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

  const igual = proposta?.resumo.length === 0;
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
            <ul className="list-disc space-y-0.5 pl-5">{proposta.resumo.map(linha => <li key={linha}>{linha}</li>)}</ul>
            <p>
              Você perde o que mudou na trilha desta semana em diante, incluindo atividades que você mesmo colocou.
              Estudos, questões, metas concluídas e matérias que você criou continuam.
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
  const acao = 'block text-left font-medium text-primary underline-offset-4 hover:underline';
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Plano do mentor</h2>
      <p className="mt-1 break-words text-[15px] text-muted-foreground">{mentoria.cargo}</p>
      <div className="mt-3 space-y-2 text-[15px]">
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
