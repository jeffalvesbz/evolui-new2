import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, signupSchema, forgotPasswordSchema, type LoginInput, type SignupInput, type ForgotPasswordInput } from '../schemas/auth.schema';
import { useAuthStore } from '../stores/useAuthStore';
import { toast } from './Sonner';
import { GithubLogoIcon } from '@phosphor-icons/react';
import { AlertCircleIcon, ArrowLeftIcon, EyeIcon, EyeOffIcon } from './icons';
import { Marca } from './Marca';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

// Ícones OAuth
const GoogleIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

interface LoginPageProps {
  initialAuthMode?: 'login' | 'signup' | 'forgot';
  onVoltar?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ initialAuthMode = 'login', onVoltar }) => {
  const { login, signup, signInWithOAuth, resetPassword, loading } = useAuthStore();
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>(initialAuthMode);
  const [showPassword, setShowPassword] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const signupForm = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const forgotForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const onLoginSubmit = async (data: LoginInput) => {
    try {
      await login(data.email, data.password);
      toast.success('Login realizado com sucesso!');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao fazer login. Verifique suas credenciais.');
      loginForm.setError('root', { message: error.message });
    }
  };

  const onSignupSubmit = async (data: SignupInput) => {
    try {
      await signup(data.email, data.password, data.name);
      toast.success('Conta criada! Verifique seu email para confirmar.');
      setAuthMode('login');
      signupForm.reset();
    } catch (error: any) {
      toast.error(error.message || 'Erro ao criar conta.');
      signupForm.setError('root', { message: error.message });
    }
  };

  const onForgotSubmit = async (data: ForgotPasswordInput) => {
    try {
      await resetPassword(data.email);
      setEmailSent(true);
      toast.success('Email de recuperação enviado!');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao enviar email de recuperação.');
      forgotForm.setError('root', { message: error.message });
    }
  };

  const handleOAuthLogin = async (provider: 'google' | 'github') => {
    try {
      await signInWithOAuth(provider);
    } catch (error: any) {
      toast.error(`Erro ao fazer login com ${provider === 'google' ? 'Google' : 'GitHub'}`);
    }
  };

  const trocarModo = (modo: 'login' | 'signup' | 'forgot') => {
    setAuthMode(modo);
    setEmailSent(false);
    loginForm.reset();
    signupForm.reset();
    forgotForm.reset();
  };

  const campoSenha = (
    <button
      type="button"
      onClick={() => setShowPassword(!showPassword)}
      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
      className="pointer-events-auto -mr-1 flex h-8 w-8 items-center justify-center rounded-md hover:text-foreground"
    >
      {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
    </button>
  );
  const erroGeral = (mensagem?: string) =>
    mensagem && (
      <p role="alert" className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
        <AlertCircleIcon className="h-5 w-5 shrink-0" />
        {mensagem}
      </p>
    );
  const titulo = { login: 'Entre na sua conta', signup: 'Crie sua conta', forgot: 'Recupere sua senha' }[authMode];
  const link = 'font-semibold text-primary underline-offset-4 hover:underline';

  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-mata p-12 text-mata-foreground lg:flex">
        <Marca />
        <p className="max-w-md font-display text-5xl font-bold leading-[1.15]">
          Abra, veja a <span className="grifo">próxima meta</span> e comece.
        </p>
        <p className="max-w-sm text-mata-foreground/80">O que você não terminou ontem já está no começo da fila de hoje.</p>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex h-10 items-center justify-between">
          {onVoltar ? (
            <button type="button" onClick={onVoltar} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <ArrowLeftIcon className="h-5 w-5" />
              Voltar
            </button>
          ) : <span />}
          <Marca className="lg:hidden" />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold sm:text-4xl">{titulo}</h1>
          <p className="mb-8 mt-2 text-muted-foreground">
            {authMode === 'login' && <>Ainda não tem conta? <button type="button" className={link} onClick={() => trocarModo('signup')}>Criar conta</button></>}
            {authMode === 'signup' && <>Já tem conta? <button type="button" className={link} onClick={() => trocarModo('login')}>Entrar</button></>}
            {authMode === 'forgot' && 'Enviaremos um link para você criar uma senha nova.'}
          </p>

          {authMode !== 'forgot' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="outline" className="bg-card" disabled={loading} onClick={() => handleOAuthLogin('google')} leftIcon={<GoogleIcon className="h-5 w-5" />}>Google</Button>
                <Button type="button" variant="outline" className="bg-card" disabled={loading} onClick={() => handleOAuthLogin('github')} leftIcon={<GithubLogoIcon size={20} weight="fill" />}>GitHub</Button>
              </div>
              <p className="my-6 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou com e-mail</p>
            </>
          )}

          {authMode === 'login' && (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} noValidate className="space-y-4">
              <Input id="login-email" label="E-mail" type="email" autoComplete="email" error={loginForm.formState.errors.email?.message} {...loginForm.register('email')} />
              <Input id="login-senha" label="Senha" type={showPassword ? 'text' : 'password'} autoComplete="current-password" rightIcon={campoSenha} error={loginForm.formState.errors.password?.message} {...loginForm.register('password')} />
              <button type="button" onClick={() => trocarModo('forgot')} className={`text-sm ${link}`}>Esqueci a senha</button>
              {erroGeral(loginForm.formState.errors.root?.message)}
              <Button type="submit" size="lg" fullWidth loading={loading}>Entrar</Button>
            </form>
          )}

          {authMode === 'signup' && (
            <form onSubmit={signupForm.handleSubmit(onSignupSubmit)} noValidate className="space-y-4">
              <Input id="cadastro-nome" label="Nome" type="text" autoComplete="name" error={signupForm.formState.errors.name?.message} {...signupForm.register('name')} />
              <Input id="cadastro-email" label="E-mail" type="email" autoComplete="email" error={signupForm.formState.errors.email?.message} {...signupForm.register('email')} />
              <Input id="cadastro-senha" label="Senha" type={showPassword ? 'text' : 'password'} autoComplete="new-password" rightIcon={campoSenha} error={signupForm.formState.errors.password?.message} {...signupForm.register('password')} />
              {erroGeral(signupForm.formState.errors.root?.message)}
              <Button type="submit" size="lg" fullWidth loading={loading}>Criar conta</Button>
            </form>
          )}

          {authMode === 'forgot' && (emailSent ? (
            <div className="space-y-5">
              <p className="rounded-xl bg-success/10 p-4">Link enviado. Confira sua caixa de entrada e o spam.</p>
              <Button fullWidth size="lg" onClick={() => trocarModo('login')}>Voltar para entrar</Button>
            </div>
          ) : (
            <form onSubmit={forgotForm.handleSubmit(onForgotSubmit)} noValidate className="space-y-4">
              <Input id="recuperar-email" label="E-mail" type="email" autoComplete="email" error={forgotForm.formState.errors.email?.message} {...forgotForm.register('email')} />
              {erroGeral(forgotForm.formState.errors.root?.message)}
              <Button type="submit" size="lg" fullWidth loading={loading}>Enviar link</Button>
              <Button type="button" variant="ghost" fullWidth onClick={() => trocarModo('login')}>Voltar para entrar</Button>
            </form>
          ))}
        </div>
      </main>
    </div>
  );
};
