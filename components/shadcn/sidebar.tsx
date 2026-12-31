import * as React from 'react';
import { cn } from '../../lib/utils';
import { useIsMobile } from '../../hooks/useIsMobile';
import { MenuIcon } from '../icons';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet';

interface SidebarContextValue {
  isMobile: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
}

const SidebarContext = React.createContext<SidebarContextValue | null>(null);

const useSidebar = () => {
  const context = React.useContext(SidebarContext);
  if (!context) throw new Error('useSidebar precisa estar dentro de SidebarProvider.');
  return context;
};

const SidebarProvider: React.FC<React.ComponentProps<'div'>> = ({ className, children, ...props }) => {
  const isMobile = useIsMobile(1024);
  const [openMobile, setOpenMobile] = React.useState(false);
  const valor = React.useMemo(() => ({ isMobile, openMobile, setOpenMobile }), [isMobile, openMobile]);
  return (
    <SidebarContext.Provider value={valor}>
      <div className={cn('flex w-full', className)} {...props}>{children}</div>
    </SidebarContext.Provider>
  );
};

/** Coluna fixa no computador e gaveta abaixo de 1024px. */
const Sidebar: React.FC<React.ComponentProps<'div'>> = ({ className, children, ...props }) => {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent className="bg-sidebar text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Telas do Eleva</SheetDescription>
          <div className="flex h-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <div className={cn('hidden h-full w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex', className)} {...props}>
      {children}
    </div>
  );
};

const SidebarTrigger: React.FC<React.ComponentProps<'button'>> = ({ className, ...props }) => {
  const { setOpenMobile } = useSidebar();
  return (
    <button type="button" aria-label="Abrir menu" onClick={() => setOpenMobile(true)} className={cn('flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted', className)} {...props}>
      <MenuIcon className="h-6 w-6" />
    </button>
  );
};

const SidebarHeader: React.FC<React.ComponentProps<'div'>> = ({ className, ...props }) => (
  <div className={cn('px-7 pb-1 pt-5', className)} {...props} />
);

const SidebarContent: React.FC<React.ComponentProps<'nav'>> = ({ className, ...props }) => (
  <nav className={cn('min-h-0 flex-1 overflow-y-auto px-3.5 pb-7', className)} {...props} />
);

const SidebarGroup: React.FC<React.ComponentProps<'div'>> = ({ className, ...props }) => <div className={cn('pt-4', className)} {...props} />;

const SidebarGroupLabel: React.FC<React.ComponentProps<'h2'>> = ({ className, ...props }) => (
  <h2 className={cn('mb-1 px-3.5 text-sm font-semibold tracking-normal text-sidebar-foreground/70', className)} {...props} />
);

const SidebarMenu: React.FC<React.ComponentProps<'ul'>> = ({ className, ...props }) => <ul className={cn('flex flex-col', className)} {...props} />;

const SidebarMenuButton: React.FC<React.ComponentProps<'button'> & { isActive?: boolean }> = ({ className, isActive, ...props }) => (
  <button
    type="button"
    aria-current={isActive ? 'page' : undefined}
    className={cn(
      'group/item flex min-h-11 w-full items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-base font-medium transition-colors focus-visible:outline-offset-[-3px] lg:min-h-10 [&>svg]:h-5 [&>svg]:w-5 [&>svg]:shrink-0',
      isActive ? 'bg-sidebar-primary font-bold text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent',
      className
    )}
    {...props}
  />
);

const SidebarMenuBadge: React.FC<React.ComponentProps<'span'>> = ({ className, ...props }) => (
  <span className={cn('ml-auto text-sm font-bold tabular-nums text-sidebar-badge group-aria-[current=page]/item:text-sidebar-primary-foreground', className)} {...props} />
);

export {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton,
  SidebarProvider, SidebarTrigger, useSidebar,
};
