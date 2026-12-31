import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftIcon, EditIcon, Trash2Icon } from '../../../../components/icons';
import LoadingSpinner from '../../../../components/LoadingSpinner';
import { toast } from '../../../../components/Sonner';
import { Button } from '../../../../components/ui/Button';
import { excluirCargo } from '../../../../services/cargosService';
import type { PlanoCargo } from '../../../../utils/planoCargo';
import AbaAlunos from './AbaAlunos';
import AbaCadernos from './AbaCadernos';
import AbaCiclo from './AbaCiclo';
import AbaMaterias from './AbaMaterias';
import AbaSemanas from './AbaSemanas';
import BotaoIcone from './BotaoIcone';
import CargoModal from './CargoModal';
import { usePlanoCargo } from './usePlanoCargo';

const ABAS = [
  { id: 'materias', nome: 'Matérias' },
  { id: 'cadernos', nome: 'Cadernos' },
  { id: 'semanas', nome: 'Semanas' },
  { id: 'ciclo', nome: 'Ciclo' },
  { id: 'alunos', nome: 'Alunos' },
];

const formatarData = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

const EditorCargo: React.FC<{ id: string }> = ({ id }) => {
  const navigate = useNavigate();
  const { cargo, carga, gravacao, mudar, gravar, carregar, descartar } = usePlanoCargo(id);
  const [aba, setAba] = useState('materias');
  const [editando, setEditando] = useState(false);

  if (carga === 'carregando') return <LoadingSpinner />;
  if (carga !== 'pronto' || !cargo) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <p>{carga === 'inexistente' ? 'Este cargo não existe mais.' : 'Não foi possível carregar o cargo.'}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={carga === 'inexistente' ? () => navigate('/admin/cargos') : carregar}>
          {carga === 'inexistente' ? 'Ver cargos' : 'Tentar de novo'}
        </Button>
      </div>
    );
  }

  const mudarPlano = (plano: PlanoCargo) => mudar({ plano });
  const detalhes = [cargo.orgao, cargo.banca, cargo.data_prova && `Prova em ${formatarData(cargo.data_prova)}`].filter(Boolean).join(' · ');

  const excluir = async () => {
    if (!window.confirm(`Excluir “${cargo.nome}” e todo o plano dele? Não dá para desfazer.`)) return;
    try {
      await excluirCargo(cargo.id);
      descartar();
      navigate('/admin/cargos');
    } catch (e) {
      console.error('Erro ao excluir cargo:', e);
      toast.error('Não foi possível excluir o cargo.');
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <Link to="/admin/cargos" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="h-4 w-4" />Cargos
        </Link>
        <div className="mt-2 flex items-start gap-2">
          <h1 className="min-w-0 flex-1 text-3xl font-bold sm:text-4xl">{cargo.nome}</h1>
          <BotaoIcone icon={EditIcon} label="Editar dados do cargo" onClick={() => setEditando(true)} />
          <BotaoIcone icon={Trash2Icon} label="Excluir cargo" perigo onClick={excluir} />
        </div>
        <div className="mt-1.5 flex flex-wrap justify-between gap-x-6 gap-y-1 text-muted-foreground">
          <p>{detalhes}</p>
          {(gravacao === 'salvo' || gravacao === 'salvando') && (
            <p role="status" className="text-sm">{gravacao === 'salvo' ? 'Tudo salvo' : 'Salvando…'}</p>
          )}
        </div>
      </header>

      {(gravacao === 'erro' || gravacao === 'desatualizado') && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 bg-card p-4">
          <p>
            {gravacao === 'erro'
              ? 'As últimas mudanças não foram salvas.'
              : 'Este plano foi alterado em outra aba. Recarregue para continuar; o que você mudou aqui desde então será perdido.'}
          </p>
          <Button size="sm" variant="outline" onClick={gravacao === 'erro' ? gravar : carregar}>
            {gravacao === 'erro' ? 'Tentar de novo' : 'Recarregar'}
          </Button>
        </div>
      )}

      <div role="tablist" aria-label="Partes do plano" className="flex gap-5 overflow-x-auto border-b border-border sm:gap-6">
        {ABAS.map(({ id: abaId, nome }) => (
          <button
            key={abaId}
            type="button"
            role="tab"
            aria-selected={aba === abaId}
            onClick={() => setAba(abaId)}
            className={`-mb-px h-11 shrink-0 border-b-2 text-[15px] transition-colors ${
              aba === abaId ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {nome}
          </button>
        ))}
      </div>

      {aba === 'materias' && <AbaMaterias plano={cargo.plano} onMudar={mudarPlano} />}
      {aba === 'cadernos' && <AbaCadernos plano={cargo.plano} onMudar={mudarPlano} />}
      {aba === 'semanas' && <AbaSemanas plano={cargo.plano} onMudar={mudarPlano} />}
      {aba === 'ciclo' && <AbaCiclo plano={cargo.plano} onMudar={mudarPlano} />}
      {aba === 'alunos' && <AbaAlunos cargo={cargo} onMudarCodigo={codigo_convite => mudar({ codigo_convite })} />}

      {editando && (
        <CargoModal
          titulo="Dados do cargo"
          rotulo="Salvar"
          inicial={cargo}
          onClose={() => setEditando(false)}
          onSalvar={async dados => {
            mudar(dados);
            setEditando(false);
          }}
        />
      )}
    </div>
  );
};

const AdminCargo: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  return <EditorCargo key={id} id={id} />;
};

export default AdminCargo;
