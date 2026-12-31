import React, { useEffect, useMemo, useState } from 'react';
import { getMetasEtapas } from '../services/metasService';
import type { Disciplina, Revisao, SessaoEstudo } from '../types';
import { calcularEtapas, porcentagem, type Contagem, type EtapasAssunto, type EtapasTotais, type MetaEtapa } from '../utils/progressoEtapas';
import { ChevronDownIcon } from './icons';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { ProgressBar } from './ui/ProgressBar';

const ETAPAS: { chave: keyof EtapasTotais; nome: string; vazio: string }[] = [
    { chave: 'teoria', nome: 'Teoria', vazio: 'Sem assuntos' },
    { chave: 'questoes', nome: 'Questões', vazio: 'Sem assuntos' },
    { chave: 'revisoes', nome: 'Revisões', vazio: 'Nenhuma agendada' },
];

const deTotal = ({ feitos, total }: Contagem, vazio: string) => (total ? `${feitos} de ${total}` : vazio);

const Barras: React.FC<{ etapas: EtapasTotais; contexto: string; className?: string }> = ({ etapas, contexto, className = '' }) => (
    <div className={`grid grid-cols-3 gap-3 sm:gap-6 ${className}`}>
        {ETAPAS.map(({ chave, nome, vazio }) => (
            <div key={chave} className="flex min-w-0 flex-col justify-between gap-1.5">
                <span className="flex flex-col justify-between gap-x-2 text-sm sm:flex-row">
                    <span>{nome}</span>
                    <span className="tabular-nums text-muted-foreground">{deTotal(etapas[chave], vazio)}</span>
                </span>
                <ProgressBar value={porcentagem(etapas[chave].feitos, etapas[chave].total)} label={`${nome}, ${contexto}`} />
            </div>
        ))}
    </div>
);

const TEORIA: Record<EtapasAssunto['teoria'], string> = {
    concluida: 'Teoria concluída',
    andamento: 'Teoria em andamento',
    nao_iniciada: 'Teoria não iniciada',
};

const textoQuestoes = ({ questoes, certas, metasQuestoes: metas }: EtapasAssunto) =>
    [
        questoes > 0 && `${questoes} ${questoes === 1 ? 'questão' : 'questões'}, ${porcentagem(certas, questoes)}% de acertos`,
        metas.total > 0 && `${metas.feitos} de ${metas.total} ${metas.total === 1 ? 'meta' : 'metas'} de questões`,
    ].filter(Boolean).join('; ') || 'Sem questões';

const textoRevisoes = ({ revisoes: r }: EtapasAssunto) =>
    r.total ? `${r.feitos} de ${r.total} ${r.total === 1 ? 'revisão' : 'revisões'}` : 'Sem revisões';

const LinhaAssunto: React.FC<{ assunto: EtapasAssunto }> = ({ assunto }) => {
    const cor = (feito: boolean) => (feito ? 'text-foreground' : 'text-muted-foreground');
    return (
        <li className="grid gap-x-6 gap-y-0.5 py-3 text-sm md:grid-cols-[minmax(0,1fr)_10rem_14rem_7rem]">
            <span className="break-words text-[15px] font-medium">{assunto.titulo}</span>
            <span className={cor(assunto.teoria === 'concluida')}>{TEORIA[assunto.teoria]}</span>
            <span className={cor(assunto.questoes > 0 || assunto.metasQuestoes.feitos > 0)}>{textoQuestoes(assunto)}</span>
            <span className={cor(assunto.revisoes.feitos > 0)}>{textoRevisoes(assunto)}</span>
        </li>
    );
};

interface ProgressoEtapasProps {
    studyPlanId: string;
    disciplinas: Disciplina[];
    sessoes: SessaoEstudo[];
    revisoes: Revisao[];
}

/** O que já foi feito de teoria, questões e revisões, no geral, por matéria e por assunto. */
export const ProgressoEtapas: React.FC<ProgressoEtapasProps> = ({ studyPlanId, disciplinas, sessoes, revisoes }) => {
    const [metas, setMetas] = useState<MetaEtapa[]>([]);
    const [falhou, setFalhou] = useState(false);

    useEffect(() => {
        let ativo = true;
        setMetas([]);
        setFalhou(false);
        getMetasEtapas(studyPlanId)
            .then(dados => ativo && setMetas(dados))
            .catch(erro => {
                console.error('Falha ao carregar as metas do progresso por etapa:', erro);
                if (ativo) setFalhou(true);
            });
        return () => {
            ativo = false;
        };
    }, [studyPlanId]);

    const etapas = useMemo(
        () => calcularEtapas({ disciplinas, sessoes, revisoes, metas }),
        [disciplinas, sessoes, revisoes, metas]
    );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Progresso por etapa</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                    Assuntos com teoria concluída, assuntos com questões feitas e revisões feitas.
                </p>
            </CardHeader>
            <CardContent>
                {etapas.disciplinas.length === 0 ? (
                    <p className="text-[15px] text-muted-foreground">Cadastre os assuntos do edital para acompanhar cada etapa.</p>
                ) : (
                    <>
                        {falhou && (
                            <p className="mb-4 text-sm text-destructive">
                                Não foi possível carregar suas metas. As metas de questões e de revisão ficaram fora desta conta.
                            </p>
                        )}
                        <Barras etapas={etapas.geral} contexto="plano inteiro" />
                        <div className="mt-6 divide-y divide-border border-t border-border">
                            {etapas.disciplinas.map(d => (
                                <details key={d.id} className="group">
                                    <summary className="cursor-pointer list-none py-4 [&::-webkit-details-marker]:hidden">
                                        <span className="mb-2.5 flex items-center justify-between gap-3">
                                            <span className="min-w-0 break-words font-semibold">{d.nome}</span>
                                            <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                                        </span>
                                        <Barras etapas={d} contexto={d.nome} />
                                    </summary>
                                    <ul className="mb-4 divide-y divide-border rounded-xl bg-muted/50 px-4">
                                        {d.assuntos.map(a => <LinhaAssunto key={a.id} assunto={a} />)}
                                    </ul>
                                </details>
                            ))}
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
};
