import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import PortalButton from '@/components/glass/PortalButton'
import { useLogin } from '@/hooks/useAuth'
import { cn } from '@/utils'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})
type LoginForm = z.infer<typeof loginSchema>

const REMEMBER_KEY = 'crimeai-login-email'

function rememberedEmail(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [remember, setRemember] = useState(() => rememberedEmail() !== '')
  const login = useLogin()
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: rememberedEmail() },
  })

  const onSubmit = (data: LoginForm) => {
    try {
      if (remember) localStorage.setItem(REMEMBER_KEY, data.email)
      else localStorage.removeItem(REMEMBER_KEY)
    } catch {
      // Continue signing in when browser storage is unavailable.
    }
    login.mutate(data)
  }

  return (
    <main className="grid flex-1 place-items-center px-4 py-10 sm:py-16">
      <section aria-labelledby="login-title" className="public-card w-full max-w-[28rem] rounded-2xl border border-border-default p-6 sm:p-8">
        <div className="mb-6">
          <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-border-default bg-bg-tertiary">
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <h1 id="login-title" className="text-3xl font-bold tracking-tight">Sign in to GoaTrail</h1>
          <p className="mt-2 text-sm text-text-secondary">Use your registered email to access the portal.</p>
        </div>

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold">Registered email</label>
            <div className="relative">
              <Mail size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input {...register('email')} id="login-email" type="email" autoComplete="username"
                className={cn('auth-input !pl-10', errors.email && 'has-error')}
                placeholder="name@example.com" aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined} />
            </div>
            {errors.email && <p id="email-error" role="alert" className="mt-1.5 text-xs font-medium">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <label htmlFor="login-password" className="text-sm font-semibold">Password</label>
              <button type="button" onClick={() => setShowReset(!showReset)} aria-expanded={showReset} aria-controls="password-reset"
                className="rounded-sm text-xs font-medium text-text-secondary underline underline-offset-4 hover:text-text-primary">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input {...register('password')} id="login-password" type={showPassword ? 'text' : 'password'}
                className={cn('auth-input !pl-10 !pr-12', errors.password && 'has-error')}
                autoComplete="current-password" aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-1 right-1 grid w-9 place-items-center rounded-md text-text-secondary hover:bg-bg-hover hover:text-text-primary"
                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && <p id="password-error" role="alert" className="mt-1.5 text-xs font-medium">{errors.password.message}</p>}
            <p id="password-reset" hidden={!showReset} className="mt-3 rounded-lg border border-border-default bg-bg-tertiary px-3 py-2 text-xs leading-relaxed text-text-secondary">
              Contact your unit administrator with your badge number to request a temporary password.
            </p>
          </div>

          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-text-secondary">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--text-primary))]"
              checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            Remember my email on this browser
          </label>

          <PortalButton solid type="submit" disabled={login.isPending} className="min-h-12 w-full">
            {login.isPending ? 'Signing in…' : <>Sign in <ArrowRight size={16} aria-hidden="true" /></>}
          </PortalButton>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
          <p className="text-sm text-text-secondary">Need a portal account?</p>
          <PortalButton to="/request-access" size="sm">Request access</PortalButton>
        </div>
      </section>
    </main>
  )
}
