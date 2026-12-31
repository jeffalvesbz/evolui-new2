import React, { useState } from 'react';
import { ChevronDownIcon, LinkIcon } from '../../../../components/icons';
import { toast } from '../../../../components/Sonner';
import { Textarea } from '../../../../components/ui/Textarea';
import { normalizarLink } from '../../../../utils/links';
import { colarCadernos, type MateriaPlano, type PlanoCargo } from '../../../../utils/planoCargo';

interface AbaProps {
  plano: PlanoCargo;
  onMudar: (plano: PlanoCargo) => void;
}

/** Link gravado ao sair do campo. Vazio tira o caderno. */
const CampoCaderno: React.FC<{
  nome: string;
  valor?: string;
  placeholder: string;
  forte?: boolean;
  onSalvar: (caderno: string | undefined) => void;
  onColarVarios?: (texto: string) => void;
}> = ({ nome, valor = '', placeholder, forte, onSalvar, onColarVarios }) => {
  const [texto, setTexto] = useState<string | null>(null);
  const [invalido, setInvalido] = useState(false);

  const confirmar = () => {
    if (texto === null) return;
    const link = normalizarLink(texto);
    if (texto.trim() && !link) {
      setInvalido(true);
      return;
    }
    if ((link ?? '') !== valor) onSalvar(link ?? undefined);
    setTexto(null);
  };

  return (
    <li className="grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-2">
      <span className={`min-w-0 break-words ${forte ? 'font-semibold' : ''}`}>{nome}</span>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <input
            aria-label={`Caderno de ${nome}`}
            aria-invalid={invalido}
            inputMode="url"
            maxLength={2000}
            placeholder={placeholder}
            value={texto ?? valor}
            onChange={e => {
              setTexto(e.target.value);
              setInvalido(false);
            }}
            onPaste={e => {
              const colado = e.clipboardData.getData('text');
              if (!onColarVarios || !colado.trim().includes('\n')) return;
              e.preventDefault();
              setTexto(null);
              setInvalido(false);
              onColarVarios(colado);
            }}
            onBlur={confirmar}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                setTexto(null);
                setInvalido(false);
              }
            }}
            className={`h-10 min-w-0 flex-1 rounded-lg border bg-input px-3 text-[15px] transition-colors focus:border-primary focus:outline-none ${
              invalido ? 'border-destructive' : 'border-border'
            }`}
          />
          {valor && texto === null && (
            <a
              href={valor}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir o caderno de ${nome}`}
              title="Abrir o caderno"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LinkIcon className="h-[18px] w-[18px]" />
            </a>
          )}
        </div>
        {invalido && <p role="alert" className="mt-1 text-sm text-destructive">Confira o endereço do caderno.</p>}
      </div>
    </li>
  );
};

const Materia: React.FC<{ materia: MateriaPlano; inicialAberta: boolean; onTrocar: (m: MateriaPlano) => void }> = ({
  materia, inicialAberta, onTrocar,
}) => {
  const [aberta, setAberta] = useState(inicialAberta);
  const total = materia.assuntos.length;
  const prontos = materia.assuntos.filter(a => a.caderno).length;
  const situacao = [
    materia.caderno && 'caderno da matéria',
    total > 0 && `${prontos} de ${total} ${total === 1 ? 'assunto' : 'assuntos'}`,
  ].filter(Boolean).join(' + ') || 'sem caderno';

  const colar = (inicio: number, texto: string) => {
    const { assuntos, colados, ignorados } = colarCadernos(materia.assuntos, inicio, texto);
    if (colados > 0) onTrocar({ ...materia, assuntos });
    const resumo = colados === 1 ? '1 caderno preenchido' : `${colados} cadernos preenchidos`;
    if (ignorados === 0) toast.success(`${resumo}.`);
    else toast.warning(`${resumo}. ${ignorados === 1 ? '1 linha ficou' : `${ignorados} linhas ficaram`} de fora: não é link ou passou do último assunto.`);
  };

  return (
    <li className="px-4 py-2">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta(a => !a)}
        className="flex min-h-11 w-full items-center gap-3 py-1 text-left"
      >
        <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-3">
          <span className="block break-words font-semibold">{materia.nome}</span>
          <span className="block shrink-0 text-sm text-muted-foreground">{situacao}</span>
        </span>
        <ChevronDownIcon className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${aberta ? 'rotate-180' : ''}`} />
      </button>
      {aberta && (
        <ul className="mb-2 divide-y divide-border border-t border-border">
          <CampoCaderno
            nome="Matéria inteira"
            forte
            valor={materia.caderno}
            placeholder="Usado nos assuntos sem caderno"
            onSalvar={caderno => onTrocar({ ...materia, caderno })}
          />
          {materia.assuntos.map((assunto, i) => (
            <CampoCaderno
              key={assunto.id}
              nome={assunto.nome}
              valor={assunto.caderno}
              placeholder={materia.caderno ? 'Usa o da matéria' : 'Link do caderno'}
              onSalvar={caderno =>
                onTrocar({ ...materia, assuntos: materia.assuntos.map(a => (a.id === assunto.id ? { ...a, caderno } : a)) })}
              onColarVarios={texto => colar(i, texto)}
            />
          ))}
        </ul>
      )}
    </li>
  );
};

const AbaCadernos: React.FC<AbaProps> = ({ plano, onMudar }) => {
  const [dica, setDica] = useState(plano.dicaCaderno ?? '');

  if (plano.materias.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
        Adicione as matérias primeiro. Depois você liga cada assunto ao caderno dele aqui.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <p className="max-w-prose text-muted-foreground">
        O link aparece no botão “Caderno” de toda meta de questões do assunto, também para quem já entrou no cargo.
        Para preencher vários de uma vez, copie a coluna de links da planilha e cole no primeiro assunto.
      </p>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {plano.materias.map(materia => (
          <Materia
            key={materia.id}
            materia={materia}
            inicialAberta={plano.materias.length === 1}
            onTrocar={nova => onMudar({ ...plano, materias: plano.materias.map(m => (m.id === nova.id ? nova : m)) })}
          />
        ))}
      </ul>
      <Textarea
        id="dica-caderno"
        label="Dica padrão dos exercícios"
        helperText="Aparece nas metas de questões que não têm uma dica própria."
        placeholder="Ex.: resolva em modo aleatório, não passe do tempo e registre os acertos ao concluir."
        rows={3}
        maxLength={1000}
        value={dica}
        onChange={e => setDica(e.target.value)}
        onBlur={() => {
          const nova = dica.trim() || undefined;
          if (nova !== plano.dicaCaderno) onMudar({ ...plano, dicaCaderno: nova });
        }}
      />
    </div>
  );
};

export default AbaCadernos;
