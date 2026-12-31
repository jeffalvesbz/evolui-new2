import React, { useEffect, useState } from 'react';
import { BaseModal, ModalBody, ModalFooter, ModalHeader } from '../../../../components/ui/BaseModal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Select } from '../../../../components/ui/Select';
import { listarEditaisProntos, type DadosCargo, type EditalPronto } from '../../../../services/cargosService';

interface CargoModalProps {
  titulo: string;
  rotulo: string;
  inicial?: DadosCargo;
  /** Oferece copiar as matérias de um edital pronto (só na criação). */
  comEdital?: boolean;
  onClose: () => void;
  onSalvar: (dados: DadosCargo, editalId: string) => Promise<void>;
}

const CargoModal: React.FC<CargoModalProps> = ({ titulo, rotulo, inicial, comEdital, onClose, onSalvar }) => {
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [orgao, setOrgao] = useState(inicial?.orgao ?? '');
  const [banca, setBanca] = useState(inicial?.banca ?? '');
  const [dataProva, setDataProva] = useState(inicial?.data_prova ?? '');
  const [editais, setEditais] = useState<EditalPronto[]>([]);
  const [editalId, setEditalId] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (comEdital) listarEditaisProntos().then(setEditais).catch(e => console.error('Erro ao listar editais:', e));
  }, [comEdital]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || salvando) return;
    setSalvando(true);
    await onSalvar(
      { nome: nome.trim(), orgao: orgao.trim() || null, banca: banca.trim() || null, data_prova: dataProva || null },
      editalId
    );
    setSalvando(false);
  };

  return (
    <BaseModal isOpen onClose={onClose} size="lg">
      <ModalHeader onClose={onClose}><h2 className="text-xl font-bold">{titulo}</h2></ModalHeader>
      <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col">
        <ModalBody className="space-y-4">
          <Input label="Cargo" value={nome} onChange={e => setNome(e.target.value)} placeholder="Professor de História" required maxLength={120} />
          <Input label="Órgão" value={orgao} onChange={e => setOrgao(e.target.value)} placeholder="Secretaria de Educação" maxLength={120} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Banca" value={banca} onChange={e => setBanca(e.target.value)} maxLength={80} />
            <Input label="Data da prova" type="date" value={dataProva} onChange={e => setDataProva(e.target.value)} />
          </div>
          {editais.length > 0 && (
            <Select
              label="Matérias"
              value={editalId}
              onChange={e => setEditalId(e.target.value)}
              helperText="Copiar traz as matérias e os assuntos. O edital pronto não muda."
              options={[
                { value: '', label: 'Começar vazio' },
                ...editais.map(e => ({ value: e.id, label: `Copiar de ${e.nome}${e.cargo ? ` (${e.cargo})` : ''}` })),
              ]}
            />
          )}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={salvando} disabled={!nome.trim()}>{rotulo}</Button>
        </ModalFooter>
      </form>
    </BaseModal>
  );
};

export default CargoModal;
