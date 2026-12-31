import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRightIcon, PlusIcon } from '../../../../components/icons';
import { toast } from '../../../../components/Sonner';
import { Button } from '../../../../components/ui/Button';
import Skeleton from '../../../../components/ui/Skeleton';
import { criarCargo, listarCargos, planoDoEdital, type Cargo } from '../../../../services/cargosService';
import { planoVazio } from '../../../../utils/planoCargo';
import CargoModal from './CargoModal';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const AdminCargos: React.FC = () => {
  const navigate = useNavigate();
  const [cargos, setCargos] = useState<Cargo[] | null>(null);
  const [erro, setErro] = useState(false);
  const [criando, setCriando] = useState(false);

  const carregar = () => {
    setErro(false);
    listarCargos().then(setCargos).catch(e => {
      console.error('Erro ao carregar cargos:', e);
      setErro(true);
    });
  };

  useEffect(carregar, []);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Cargos</h1>
          <p className="mt-1.5 text-muted-foreground">Monte aqui o plano geral de cada cargo da mentoria.</p>
        </div>
        <Button leftIcon={<PlusIcon className="h-5 w-5" />} onClick={() => setCriando(true)}>Novo cargo</Button>
      </header>

      {erro ? (
        <div className="rounded-2xl border border-border bg-card p-6">
          <p>Não foi possível carregar os cargos.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={carregar}>Tentar de novo</Button>
        </div>
      ) : !cargos ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : cargos.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-xl font-bold">Nenhum cargo ainda</h2>
          <p className="mt-1.5 max-w-prose text-muted-foreground">
            Crie o primeiro, por exemplo “Professor de História”. Depois você coloca as matérias, monta as semanas e o ciclo.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {cargos.map(cargo => (
            <li key={cargo.id}>
              <button
                type="button"
                onClick={() => navigate(`/admin/cargos/${cargo.id}`)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{cargo.nome}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {[
                      cargo.orgao,
                      plural(cargo.plano.materias.length, 'matéria', 'matérias'),
                      plural(cargo.plano.semanas.length, 'semana', 'semanas'),
                    ].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {criando && (
        <CargoModal
          titulo="Novo cargo"
          rotulo="Criar cargo"
          comEdital
          onClose={() => setCriando(false)}
          onSalvar={async (dados, editalId) => {
            try {
              const plano = editalId ? await planoDoEdital(editalId) : planoVazio();
              const cargo = await criarCargo(dados, plano);
              navigate(`/admin/cargos/${cargo.id}`);
            } catch (e) {
              console.error('Erro ao criar cargo:', e);
              toast.error('Não foi possível criar o cargo.');
            }
          }}
        />
      )}
    </div>
  );
};

export default AdminCargos;
