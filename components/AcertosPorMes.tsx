import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Disciplina, SessaoEstudo } from '../types';
import { getSaoPauloDateISO, parseLocalDateISO } from '../utils/dateUtils';
import { calcularAcertosPorMes, type AcertosMes } from '../utils/progressoEtapas';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Select } from './ui/Select';

const nomeMes = (mes: string, formato: string) => format(parseLocalDateISO(`${mes}-01`), formato, { locale: ptBR });

const Dica: React.FC<{ active?: boolean; payload?: { payload: AcertosMes }[] }> = ({ active, payload }) => {
    const mes = payload?.[0]?.payload;
    if (!active || !mes || mes.acertos === null) return null;
    return (
        <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-md">
            <p className="text-muted-foreground">{nomeMes(mes.mes, "MMMM 'de' yyyy")}</p>
            <p className="font-semibold">{mes.acertos}% de acertos</p>
            <p>{mes.certas} de {mes.questoes} questões</p>
        </div>
    );
};

/** % de acertos mês a mês. Mês sem questões fica sem ponto. */
export const AcertosPorMes: React.FC<{ disciplinas: Disciplina[]; sessoes: SessaoEstudo[] }> = ({ disciplinas, sessoes }) => {
    const [disciplinaId, setDisciplinaId] = useState('');
    const hoje = getSaoPauloDateISO();

    const opcoes = useMemo(() => {
        const comQuestoes = new Set(
            sessoes.filter(s => (s.questoes_certas ?? 0) + (s.questoes_erradas ?? 0) > 0).map(s => s.topico_id)
        );
        return disciplinas.filter(d => d.topicos?.some(t => comQuestoes.has(t.id)));
    }, [disciplinas, sessoes]);
    const escolhida = opcoes.find(d => d.id === disciplinaId);
    const meses = useMemo(
        () => calcularAcertosPorMes(sessoes, hoje, escolhida && new Set(escolhida.topicos.map(t => t.id))),
        [sessoes, hoje, escolhida]
    );
    const temDados = meses.some(m => m.acertos !== null);

    return (
        // relative: a lista só para leitor de tela não pode aumentar a página
        <Card className="relative">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <CardTitle>Acertos por mês</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">Questões registradas nos estudos, sem os simulados.</p>
                </div>
                {opcoes.length > 0 && (
                    <div className="sm:w-64">
                        <Select
                            aria-label="Matéria do gráfico de acertos"
                            value={escolhida?.id ?? ''}
                            onChange={e => setDisciplinaId(e.target.value)}
                            options={[{ value: '', label: 'Todas as matérias' }, ...opcoes.map(d => ({ value: d.id, label: d.nome }))]}
                        />
                    </div>
                )}
            </CardHeader>
            <CardContent>
                {temDados ? (
                    <>
                        <div aria-hidden>
                            <ResponsiveContainer width="100%" height={260}>
                                <LineChart data={meses} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                                    <CartesianGrid vertical={false} stroke="var(--color-border)" />
                                    <XAxis dataKey="mes" tickFormatter={m => nomeMes(m, 'MMM')} stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" stroke="var(--color-muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                                    <Tooltip content={<Dica />} cursor={{ stroke: 'var(--color-border)' }} />
                                    <Line
                                        type="linear"
                                        dataKey="acertos"
                                        stroke="var(--color-primary)"
                                        strokeWidth={2}
                                        dot={{ r: 4, fill: 'var(--color-primary)', stroke: 'var(--color-card)', strokeWidth: 2 }}
                                        activeDot={{ r: 6 }}
                                        isAnimationActive={false}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <ul className="sr-only">
                            {meses.filter(m => m.acertos !== null).map(m => (
                                <li key={m.mes}>{nomeMes(m.mes, "MMMM 'de' yyyy")}: {m.acertos}%, {m.certas} de {m.questoes} questões</li>
                            ))}
                        </ul>
                        <p className="mt-2 text-sm text-muted-foreground">Os meses sem questões ficam sem ponto.</p>
                    </>
                ) : (
                    <p className="text-[15px] text-muted-foreground">
                        {opcoes.length ? 'Nenhuma questão registrada nos últimos 12 meses.' : 'Registre as questões que fizer nos estudos para ver sua evolução.'}
                    </p>
                )}
            </CardContent>
        </Card>
    );
};
