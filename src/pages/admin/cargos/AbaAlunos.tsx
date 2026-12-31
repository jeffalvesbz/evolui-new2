import React, { useCallback, useEffect, useState } from 'react';
import { toast } from '../../../../components/Sonner';
import { Button } from '../../../../components/ui/Button';
import type { Cargo } from '../../../../services/cargosService';
import { listarAlunos, type AlunoCargo } from '../../../../services/convitesService';
import { formatarCodigo, gerarCodigo } from '../../../../utils/convite';
import { getSaoPauloDateISO } from '../../../../utils/dateUtils';

interface AbaAlunosProps {
  cargo: Cargo;
  onMudarCodigo: (codigo: string | null) => void;
}

const formatarData = (iso: string) => iso.split('-').reverse().join('/');

const AbaAlunos: React.FC<AbaAlunosProps> = ({ cargo, onMudarCodigo }) => {
  const [alunos, setAlunos] = useState<AlunoCargo[] | null>(null);
  const [erro, setErro] = useState(false);
  const codigo = cargo.codigo_convite;

  const carregar = useCallback(async () => {
    setErro(false);
    try {
      setAlunos(await listarAlunos(cargo.id));
    } catch (e) {
      console.error('Erro ao listar alunos:', e);
      setErro(true);
    }
  }, [cargo.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(formatarCodigo(codigo!));
      toast.success('Código copiado.');
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie.');
    }
  };

  const trocar = () => {
    if (window.confirm('Trocar o código? O atual para de funcionar. Quem já entrou não é afetado.')) onMudarCodigo(gerarCodigo());
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Código de convite</h2>
        {codigo ? (
          <>
            <p className="mt-3 select-all font-display text-3xl font-bold tabular-nums tracking-wide">{formatarCodigo(codigo)}</p>
            <p className="mt-2 max-w-prose text-muted-foreground">
              O aluno entra no Eleva, toca em Novo edital, depois em Entrar com código do mentor.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={copiar}>Copiar código</Button>
              <Button size="sm" variant="outline" onClick={trocar}>Trocar</Button>
              <Button size="sm" variant="ghost" onClick={() => onMudarCodigo(null)}>Desligar convite</Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 max-w-prose text-muted-foreground">
              {cargo.plano.materias.length
                ? 'Gere um código e mande para seus alunos. Cada um recebe uma cópia do plano e pode mudar o que quiser nela.'
                : 'Adicione as matérias do plano antes de convidar alunos.'}
            </p>
            <Button size="sm" className="mt-4" disabled={!cargo.plano.materias.length} onClick={() => onMudarCodigo(gerarCodigo())}>
              Gerar código
            </Button>
          </>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Alunos{alunos?.length ? ` (${alunos.length})` : ''}</h2>
        <p className="mt-1 max-w-prose text-muted-foreground">
          Cada aluno fica com o plano como estava no dia em que entrou. O que você mudar depois ainda não chega a ele.
        </p>
        {erro ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <p>Não foi possível carregar os alunos.</p>
            <Button size="sm" variant="outline" onClick={carregar}>Tentar de novo</Button>
          </div>
        ) : (
          alunos && (
            <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card px-5">
              {alunos.length === 0 && <li className="py-4 text-muted-foreground">Ninguém entrou ainda.</li>}
              {alunos.map(aluno => (
                <li key={aluno.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3.5">
                  <span className="min-w-0 break-words font-semibold">{aluno.nome}</span>
                  <span className="text-sm text-muted-foreground">
                    Entrou em {formatarData(getSaoPauloDateISO(new Date(aluno.created_at)))} · Semana 1 em {formatarData(aluno.inicio)}
                  </span>
                </li>
              ))}
            </ul>
          )
        )}
      </section>
    </div>
  );
};

export default AbaAlunos;
