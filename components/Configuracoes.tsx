import React, { useState } from 'react';
import { PAGAMENTO_ATIVO } from '../src/config/pagamento';
import { useAuthStore } from '../stores/useAuthStore';
import { useEstudosStore } from '../stores/useEstudosStore';
import { TopoDaTela } from './estudar/pecas';
import { toast } from './Sonner';
import SubscriptionSection from './SubscriptionSection';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

const CAMPOS = [
  ['work', 'Foco, em minutos', 180],
  ['shortBreak', 'Pausa curta, em minutos', 60],
  ['longBreak', 'Pausa longa, em minutos', 120],
  ['cyclesBeforeLongBreak', 'Focos até a pausa longa', 12],
] as const;
type Campo = (typeof CAMPOS)[number][0];

const Configuracoes: React.FC = () => {
  const user = useAuthStore(state => state.user);
  const { pomodoroSettings, updatePomodoroSettings } = useEstudosStore();
  const guardado = (campo: Campo) => String(campo === 'cyclesBeforeLongBreak' ? pomodoroSettings[campo] : Math.round(pomodoroSettings[campo] / 60));
  const [editados, setEditados] = useState<Partial<Record<Campo, string>>>({});
  const [aviso, setAviso] = useState('');
  const mudou = CAMPOS.some(([campo]) => (editados[campo] ?? guardado(campo)) !== guardado(campo));

  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    const valores = CAMPOS.map(([campo, , maximo]) => ({ campo, maximo, valor: Number(editados[campo] ?? guardado(campo)) }));
    if (valores.some(v => !Number.isInteger(v.valor) || v.valor < 1 || v.valor > v.maximo)) return setAviso('Use números inteiros a partir de 1. O foco vai até 180 minutos.');
    updatePomodoroSettings(Object.fromEntries(valores.map(v => [v.campo, v.campo === 'cyclesBeforeLongBreak' ? v.valor : v.valor * 60])));
    setEditados({});
    toast.success('Pomodoro salvo.');
  };

  return (
    <div className="text-[17px]">
      <TopoDaTela titulo="Configurações" />
      <form onSubmit={salvar} noValidate aria-labelledby="config-pomodoro" className="mt-7 max-w-2xl">
        <h2 id="config-pomodoro" className="text-[22px] font-bold">Pomodoro</h2>
        <p className="mt-1 text-muted-foreground">Os tempos usados quando você estuda com pausas.</p>
        <div className="mt-4 grid items-end gap-4 sm:grid-cols-2">
          {CAMPOS.map(([campo, nome, maximo]) => (
            <Input key={campo} id={`pomodoro-${campo}`} label={nome} type="number" inputMode="numeric" min={1} max={maximo} value={editados[campo] ?? guardado(campo)}
              onChange={e => { setEditados({ ...editados, [campo]: e.target.value }); setAviso(''); }} />
          ))}
        </div>
        {aviso && <p role="alert" className="mt-3 text-destructive">{aviso}</p>}
        <Button type="submit" className="mt-5" disabled={!mudou}>Salvar</Button>
      </form>

      {user && (
        <section aria-labelledby="config-conta" className="mt-10 max-w-2xl">
          <h2 id="config-conta" className="text-[22px] font-bold">Sua conta</h2>
          <dl className="mt-3 border-t-2 border-foreground">
            {[['Nome', user.name], ['E-mail', user.email]].map(([nome, valor]) => (
              <div key={nome} className="flex justify-between gap-6 border-b border-border py-3"><dt className="text-muted-foreground">{nome}</dt><dd className="min-w-0 break-words text-right font-semibold">{valor}</dd></div>
            ))}
          </dl>
        </section>
      )}
      {PAGAMENTO_ATIVO && <div className="mt-10"><SubscriptionSection /></div>}
    </div>
  );
};

export default Configuracoes;
