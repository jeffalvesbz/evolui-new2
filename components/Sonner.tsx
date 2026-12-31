import React, { useState, useEffect } from 'react';
import { LoaderIcon } from './icons';

type ToastType = 'success' | 'error' | 'info' | 'warning' | 'loading';

interface ToastMessage {
  id: number | string;
  message: string;
  type: ToastType;
}

let toastId = 0;
const listeners: Array<(toast: ToastMessage) => void> = [];
const dismissListeners: Array<(id: number | string) => void> = [];

const toast = (message: string, type: ToastType = 'info') => {
  const id = ++toastId;
  listeners.forEach((listener) => {
    listener({ id, message, type });
  });
  return id;
};

toast.success = (message: string) => toast(message, 'success');
toast.error = (message: string) => toast(message, 'error');
toast.info = (message: string) => toast(message, 'info');
toast.warning = (message: string) => toast(message, 'warning');
toast.loading = (message: string) => toast(message, 'loading');
toast.dismiss = (id: number | string) => {
  dismissListeners.forEach((listener) => listener(id));
};

export { toast };

export const Toaster: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const newToastListener = (newToast: ToastMessage) => {
      setToasts((currentToasts) => {
        // Evitar mensagens duplicadas consecutivas
        const lastToast = currentToasts[currentToasts.length - 1];
        if (lastToast && lastToast.message === newToast.message && lastToast.type === newToast.type) {
          return currentToasts;
        }

        // Limitar a 3 toasts simultâneos
        const limitedToasts = currentToasts.slice(-2);
        const newToasts = [...limitedToasts, newToast];

        if (newToast.type !== 'loading') {
          setTimeout(() => {
            setToasts((current) => current.filter((t) => t.id !== newToast.id));
          }, 3000);
        }

        return newToasts;
      });
    };

    const dismissListener = (id: number | string) => {
      setToasts((current) => current.filter((t) => t.id !== id));
    };

    listeners.push(newToastListener);
    dismissListeners.push(dismissListener);

    return () => {
      const index = listeners.indexOf(newToastListener);
      if (index > -1) {
        listeners.splice(index, 1);
      }
      const dismissIndex = dismissListeners.indexOf(dismissListener);
      if (dismissIndex > -1) {
        dismissListeners.splice(dismissIndex, 1);
      }
    };
  }, []);

  const getToastClasses = (type: ToastType) => {
    switch (type) {
      case 'success':
        return 'bg-success text-white';
      case 'error':
        return 'bg-destructive text-white';
      case 'warning':
        return 'bg-marca text-marca-foreground';
      case 'loading':
        return 'border border-border bg-card text-foreground';
      default:
        return 'bg-foreground text-background';
    }
  };

  return (
    <div className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[100] space-y-2 max-w-[calc(100vw-2rem)] sm:max-w-md">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-3 py-2 sm:px-4 sm:py-3 rounded-xl shadow-lg text-sm font-medium animate-fade-in-down ${getToastClasses(t.type)} flex items-center gap-2`}
        >
          {t.type === 'loading' && (
            <LoaderIcon className="h-4 w-4 animate-spin" />
          )}
          {t.message}
        </div>
      ))}
      <style>{`
        @keyframes fade-in-down {
            0% {
                opacity: 0;
                transform: translateY(-10px);
            }
            100% {
                opacity: 1;
                transform: translateY(0);
            }
        }
        .animate-fade-in-down {
            animation: fade-in-down 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};
