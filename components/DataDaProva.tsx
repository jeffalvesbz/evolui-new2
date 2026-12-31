import React, { useState } from 'react';
import { useEditalStore } from '../stores/useEditalStore';
import { toast } from './Sonner';
import { Button } from './ui/Button';

/** Mostra a data da prova e deixa mudar ali mesmo. */
const DataDaProva: React.FC<{ hoje: string }> = ({ hoje }) => {
  const { editalAtivo, updateEdital } = useEditalStore();
  const [data, setData] = useState<string | null>(null);
  if (!editalAtivo) return null;
  const atual = (editalAtivo.data_alvo ?? '').split('T')[0];

  if (data === null) {
    const [ano, mes, dia] = atual.split('-');
    return (
      <button type="button" className="link block min-h-11 text-left" onClick={() => setData(atual)}>
        {atual ? `Prova em ${dia}/${mes}${ano === hoje.slice(0, 4) ? '' : `/${ano}`}` : 'Definir data da prova'}
      </button>
    );
  }

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    try {
      await updateEdital(editalAtivo.id, { data_alvo: data });
      setData(null);
    } catch (erro) {
      console.error('Erro ao atualizar data da prova:', erro);
      toast.error('Não foi possível salvar a data da prova.');
    }
  };
  return (
    <form onSubmit={salvar} className="flex flex-wrap items-center gap-2 pt-2">
      <input type="date" aria-label="Data da prova" value={data} onChange={e => setData(e.target.value)} className="h-11 rounded-lg border border-border bg-input px-3" />
      <Button size="sm" type="submit">Salvar</Button>
      <Button size="sm" type="button" variant="ghost" onClick={() => setData(null)}>Cancelar</Button>
    </form>
  );
};

export default DataDaProva;
