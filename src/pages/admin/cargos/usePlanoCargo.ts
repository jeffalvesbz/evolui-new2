import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buscarCargo, CargoDesatualizadoError, salvarCargo, type Cargo, type DadosCargo,
} from '../../../../services/cargosService';
import type { PlanoCargo } from '../../../../utils/planoCargo';

export type EstadoGravacao = 'salvo' | 'salvando' | 'erro' | 'desatualizado';
type Mudancas = Partial<DadosCargo> & { plano?: PlanoCargo };

const ESPERA_MS = 700;

/** Carrega um cargo e grava sozinho o que mudar, uma gravação de cada vez. */
export const usePlanoCargo = (id: string) => {
  const [cargo, setCargo] = useState<Cargo | null>(null);
  const [carga, setCarga] = useState<'carregando' | 'pronto' | 'inexistente' | 'erro'>('carregando');
  const [gravacao, setGravacao] = useState<EstadoGravacao>('salvo');

  const revisao = useRef(0);
  const pendente = useRef<Mudancas | null>(null);
  const gravando = useRef(false);
  const travado = useRef(false);
  const espera = useRef<number | undefined>(undefined);

  const gravar = useCallback(async () => {
    window.clearTimeout(espera.current);
    if (gravando.current || travado.current || !pendente.current) return;
    gravando.current = true;
    const mudancas = pendente.current;
    pendente.current = null;
    let falhou = false;
    try {
      revisao.current = await salvarCargo(id, revisao.current, mudancas);
    } catch (e) {
      falhou = true;
      pendente.current = { ...mudancas, ...(pendente.current as Mudancas | null) };
      travado.current = e instanceof CargoDesatualizadoError;
      if (!travado.current) console.error('Erro ao salvar o plano:', e);
      setGravacao(travado.current ? 'desatualizado' : 'erro');
    }
    gravando.current = false;
    if (falhou) return;
    if (pendente.current) gravar();
    else setGravacao('salvo');
  }, [id]);

  const carregar = useCallback(async () => {
    setCarga('carregando');
    try {
      const dados = await buscarCargo(id);
      pendente.current = null;
      travado.current = false;
      revisao.current = dados?.revisao ?? 0;
      setCargo(dados);
      setGravacao('salvo');
      setCarga(dados ? 'pronto' : 'inexistente');
    } catch (e) {
      console.error('Erro ao carregar o cargo:', e);
      setCarga('erro');
    }
  }, [id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Sair da tela não pode perder a última mudança.
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (!pendente.current && !gravando.current) return;
      gravar();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', avisar);
    return () => {
      window.removeEventListener('beforeunload', avisar);
      gravar();
    };
  }, [gravar]);

  const mudar = useCallback((mudancas: Mudancas) => {
    setCargo(atual => atual && { ...atual, ...mudancas });
    pendente.current = { ...pendente.current, ...mudancas };
    if (travado.current) return;
    setGravacao('salvando');
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(gravar, ESPERA_MS);
  }, [gravar]);

  /** Depois de excluir o cargo não há mais o que gravar. */
  const descartar = useCallback(() => {
    window.clearTimeout(espera.current);
    pendente.current = null;
  }, []);

  return { cargo, carga, gravacao, mudar, gravar, carregar, descartar };
};
