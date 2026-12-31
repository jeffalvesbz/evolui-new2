import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LockIcon } from './icons';
import { Button } from './ui/Button';

interface PremiumFeatureWrapperProps {
  isLocked: boolean;
  requiredPlan: 'pro' | 'premium';
  feature: string;
  children: React.ReactNode;
  blurAmount?: 'sm' | 'md' | 'lg';
  showPreview?: boolean;
}

/** Mostra o conteúdo real desfocado e o convite para o plano que o libera. */
const PremiumFeatureWrapper: React.FC<PremiumFeatureWrapperProps> = ({ isLocked, requiredPlan, feature, children, showPreview = true }) => {
  const navigate = useNavigate();
  if (!isLocked) return <>{children}</>;

  return (
    <div className="relative min-h-52 overflow-hidden rounded-2xl">
      {showPreview && (
        <div aria-hidden inert className="pointer-events-none select-none opacity-40 blur-[5px]">
          {children}
        </div>
      )}
      <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
        <div className="max-w-xs rounded-2xl border border-border bg-card p-5 text-center shadow-lg">
          <p className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <LockIcon className="h-4 w-4" />
            Plano {requiredPlan === 'premium' ? 'Premium' : 'Pro'}
          </p>
          <p className="mb-4 font-semibold leading-snug">{feature}</p>
          <Button size="sm" onClick={() => navigate('/pagamento')}>Ver planos</Button>
        </div>
      </div>
    </div>
  );
};

export default PremiumFeatureWrapper;
