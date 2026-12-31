import React, { useEffect, useMemo, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEstudosStore } from '../stores/useEstudosStore';
import { useUiStore } from '../stores/useUiStore';
import { ClockIcon, PauseIcon, PlayIcon, StopCircleIcon, XIcon, ExpandIcon, MinimizeIcon, RefreshCwIcon, CheckIcon, SettingsIcon } from './icons';

const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
};

const playNotificationSound = (audioContext: AudioContext | null) => {
    if (!audioContext) return;
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
    gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);

    oscillator.start(audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.5);
    oscillator.stop(audioContext.currentTime + 0.5);
};

const PomodoroSettings: React.FC = () => {
    const { pomodoroSettings, updatePomodoroSettings } = useEstudosStore();

    const handleUpdate = (key: keyof typeof pomodoroSettings, value: string) => {
        const minutes = parseInt(value, 10);
        if (!isNaN(minutes) && minutes > 0) {
            updatePomodoroSettings({ [key]: minutes * 60 });
        }
    };

    return (
        <div className="absolute bottom-full mb-3 right-0 bg-background border border-border p-4 rounded-lg shadow-xl w-64 space-y-3">
            <h4 className="font-bold text-sm text-foreground">Configurações Pomodoro</h4>
            <div className="flex items-center justify-between">
                <label className="text-xs text-muted-foreground">Foco (min)</label>
                <input type="number" value={pomodoroSettings.work / 60} onChange={e => handleUpdate('work', e.target.value)} className="w-16 bg-card border border-border rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </div>
            <div className="flex items-center justify-between">
                <label className="text-xs text-muted-foreground">Pausa Curta (min)</label>
                <input type="number" value={pomodoroSettings.shortBreak / 60} onChange={e => handleUpdate('shortBreak', e.target.value)} className="w-16 bg-card border border-border rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </div>
            <div className="flex items-center justify-between">
                <label className="text-xs text-muted-foreground">Pausa Longa (min)</label>
                <input type="number" value={pomodoroSettings.longBreak / 60} onChange={e => handleUpdate('longBreak', e.target.value)} className="w-16 bg-card border border-border rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </div>
        </div>
    );
};

const CronometroInteligente: React.FC = () => {
    const { sessaoAtual, pausarSessao, retomarSessao, encerrarSessaoParaSalvar, alternarModoTimer, descartarSessao, pomodoroSettings, skipBreak } = useEstudosStore();
    const { isTimerMinimized, toggleTimerMinimized, isSaveModalOpen } = useUiStore();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    // Sound effect handling
    const audioContextRef = useRef<AudioContext | null>(null);
    const lastStageRef = useRef(sessaoAtual?.pomodoroStage);
    const lastCycleRef = useRef(sessaoAtual?.pomodoroCycle);

    useEffect(() => {
        // Initialize AudioContext on user interaction (or component mount)
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }

        if (sessaoAtual?.mode === 'pomodoro') {
            const stageChanged = sessaoAtual.pomodoroStage !== lastStageRef.current;
            // Also check if it's a new cycle starting to handle the transition from long break back to work
            const cycleChanged = sessaoAtual.pomodoroCycle !== lastCycleRef.current;

            if (stageChanged || cycleChanged) {
                playNotificationSound(audioContextRef.current);
                lastStageRef.current = sessaoAtual.pomodoroStage;
                lastCycleRef.current = sessaoAtual.pomodoroCycle;
            }
        }
    }, [sessaoAtual?.pomodoroStage, sessaoAtual?.pomodoroCycle, sessaoAtual?.mode]);

    // Sync timer when app becomes visible (fixes background throttling issues on mobile)
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                useEstudosStore.getState().syncTimer();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleVisibilityChange);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleVisibilityChange);
        };
    }, []);

    const { displayTime, progress, pomodoroStatusText } = useMemo(() => {
        if (!sessaoAtual) return { displayTime: '00:00:00', progress: 0, pomodoroStatusText: '' };

        if (sessaoAtual.mode === 'cronometro') {
            return {
                displayTime: formatTime(sessaoAtual.elapsedSeconds),
                progress: 0, // No progress bar for regular cronometro
                pomodoroStatusText: 'Tempo contando',
            };
        }

        // Pomodoro Mode
        const stageDuration = pomodoroSettings[sessaoAtual.pomodoroStage === 'work' ? 'work' : sessaoAtual.pomodoroStage === 'short_break' ? 'shortBreak' : 'longBreak'];
        const remaining = stageDuration - sessaoAtual.elapsedSeconds;
        const display = formatTime(remaining > 0 ? remaining : 0);
        const prog = stageDuration > 0 ? (sessaoAtual.elapsedSeconds / stageDuration) * 100 : 0;

        let statusText = '';
        switch (sessaoAtual.pomodoroStage) {
            case 'work': statusText = `Foco ${sessaoAtual.pomodoroCycle + 1}`; break;
            case 'short_break': statusText = 'Pausa curta'; break;
            case 'long_break': statusText = 'Pausa longa'; break;
        }

        return { displayTime: display, progress: prog, pomodoroStatusText: statusText };
    }, [sessaoAtual, pomodoroSettings]);

    useEffect(() => {
        if (sessaoAtual) {
            document.title = `${displayTime} - ${sessaoAtual.topico.nome}`;
        } else {
            document.title = 'Eleva: Planejador de Estudos';
        }
    }, [sessaoAtual, displayTime]);

    if (!sessaoAtual) return null;

    const rodando = sessaoAtual.status === 'running';
    const pomodoro = sessaoAtual.mode === 'pomodoro';
    const claro = 'transition-colors hover:bg-mata-foreground/10';

    if (isTimerMinimized) {
        return (
            <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="fixed bottom-20 right-4 z-50 flex h-14 items-center gap-1 rounded-2xl bg-mata px-2 text-mata-foreground shadow-xl lg:bottom-6 lg:right-6"
            >
                <button type="button" onClick={rodando ? pausarSessao : retomarSessao} aria-label={rodando ? 'Pausar' : 'Retomar'} className="flex h-10 w-10 items-center justify-center rounded-xl bg-marca text-marca-foreground">
                    {rodando ? <PauseIcon className="h-5 w-5" weight="fill" /> : <PlayIcon className="h-5 w-5" weight="fill" />}
                </button>
                <button type="button" onClick={toggleTimerMinimized} aria-label="Abrir cronômetro" className={`rounded-xl px-3 text-left ${claro}`}>
                    <span className="block max-w-40 truncate text-xs text-mata-foreground/75">{sessaoAtual.topico.nome}</span>
                    <span className="block font-display text-xl font-bold leading-tight tabular-nums">{displayTime}</span>
                </button>
                <button type="button" onClick={encerrarSessaoParaSalvar} aria-label="Encerrar e salvar" className={`flex h-10 w-10 items-center justify-center rounded-xl ${claro}`}>
                    <StopCircleIcon className="h-6 w-6" />
                </button>
            </motion.div>
        );
    }

    return (
        <motion.div
            role="region"
            aria-label="Cronômetro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className={`fixed inset-0 z-[90] flex flex-col bg-mata text-mata-foreground ${isSaveModalOpen ? 'pointer-events-none' : ''}`}
        >
            <div className="flex items-center justify-between p-4 sm:p-6">
                <button type="button" onClick={toggleTimerMinimized} className={`flex h-11 items-center gap-2 rounded-lg px-3 ${claro}`}>
                    <MinimizeIcon className="h-5 w-5" />
                    Minimizar
                </button>
                <button type="button" onClick={() => descartarSessao()} className={`flex h-11 items-center gap-2 rounded-lg px-3 ${claro}`}>
                    <XIcon className="h-5 w-5" />
                    Descartar
                </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 text-center">
                <h1 className="max-w-3xl break-words text-2xl font-bold leading-snug sm:text-3xl">
                    <span className="grifo">{sessaoAtual.topico.nome}</span>
                </h1>
                <p role="timer" className="my-6 font-display text-[clamp(4rem,18vw,11rem)] font-bold leading-none tracking-tight tabular-nums">
                    {displayTime}
                </p>
                <p className="h-6 text-mata-foreground/80">{!rodando ? 'Pausado' : pomodoro ? pomodoroStatusText : 'Tempo contando'}</p>
                {pomodoro && (
                    <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-mata-foreground/15">
                        <div className="h-full rounded-full bg-marca" style={{ width: `${progress}%` }} />
                    </div>
                )}
                <div className="mt-8 inline-flex rounded-xl bg-mata-foreground/10 p-1">
                    {(['cronometro', 'pomodoro'] as const).map(modo => (
                        <button
                            key={modo}
                            type="button"
                            aria-pressed={sessaoAtual.mode === modo}
                            onClick={sessaoAtual.mode !== modo ? alternarModoTimer : undefined}
                            className={`h-10 rounded-lg px-4 text-[15px] ${sessaoAtual.mode === modo ? 'bg-mata-foreground font-semibold text-mata' : 'text-mata-foreground/80'}`}
                        >
                            {modo === 'cronometro' ? 'Cronômetro' : 'Pomodoro'}
                        </button>
                    ))}
                </div>
            </div>

            <div className="relative flex flex-wrap items-center justify-center gap-3 p-6 pb-10">
                {pomodoro && (
                    <div className="relative">
                        <button type="button" onClick={() => setIsSettingsOpen(!isSettingsOpen)} aria-label="Ajustar pomodoro" className={`flex h-12 w-12 items-center justify-center rounded-xl ${claro}`}>
                            <SettingsIcon className="h-6 w-6" />
                        </button>
                        {isSettingsOpen && <PomodoroSettings />}
                    </div>
                )}
                {pomodoro && sessaoAtual.pomodoroStage !== 'work' && (
                    <button type="button" onClick={skipBreak} className={`h-12 rounded-xl border border-mata-foreground/30 px-6 font-semibold ${claro}`}>
                        Pular pausa
                    </button>
                )}
                <button type="button" onClick={rodando ? pausarSessao : retomarSessao} className={`flex h-12 items-center gap-2 rounded-xl border border-mata-foreground/30 px-6 font-semibold ${claro}`}>
                    {rodando ? <PauseIcon className="h-5 w-5" weight="fill" /> : <PlayIcon className="h-5 w-5" weight="fill" />}
                    {rodando ? 'Pausar' : 'Retomar'}
                </button>
                <button type="button" onClick={encerrarSessaoParaSalvar} className="h-12 rounded-xl bg-marca px-6 font-semibold text-marca-foreground">
                    Encerrar e salvar
                </button>
            </div>
        </motion.div>
    );
};

export default CronometroInteligente;