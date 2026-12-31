import { useEffect, useState } from 'react';
import { getMetasEtapas } from '../services/metasService';
import type { MetaEtapa } from '../utils/progressoEtapas';

/** Metas de questões e revisão do plano inteiro; a store só guarda as recentes. */
export const useMetasDoPlano = (studyPlanId?: string) => {
  const [metas, setMetas] = useState<MetaEtapa[]>([]);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (!studyPlanId) return;
    let ativo = true;
    setMetas([]);
    setFalhou(false);
    getMetasEtapas(studyPlanId)
      .then(dados => ativo && setMetas(dados))
      .catch(erro => {
        console.error('Falha ao carregar as metas do progresso:', erro);
        if (ativo) setFalhou(true);
      });
    return () => { ativo = false; };
  }, [studyPlanId]);
  return { metas, falhou };
};
