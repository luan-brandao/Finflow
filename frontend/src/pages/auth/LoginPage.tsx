import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react'
import Logo from '../../components/Logo'
import AuthShell from '../../components/AuthShell'
import authService from '../../services/authService'
import axios from 'axios'

export default function LoginPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [generalError, setGeneralError] = useState('')
  const [isSubmitted, setIsSubmitted] = useState(false)

  const validateEmail = (val: string) => {
    if (!val) return 'O e-mail é obrigatório'
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(val)) {
      return 'Insira um e-mail válido'
    }
    return ''
  }

  const validatePassword = (val: string) => {
    if (!val) return 'A senha é obrigatória'
    if (val.length < 6) {
      return 'A senha deve ter no mínimo 6 caracteres'
    }
    return ''
  }

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setEmail(value)
    if (isSubmitted) {
      setEmailError(validateEmail(value))
    }
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setPassword(value)
    if (isSubmitted) {
      setPasswordError(validatePassword(value))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitted(true)
    setGeneralError('')

    const eErr = validateEmail(email)
    const pErr = validatePassword(password)

    setEmailError(eErr)
    setPasswordError(pErr)

    if (eErr || pErr) {
      return
    }

    setIsLoading(true)

    try {
      const response = await authService.login({ email, password })
      if (response && response.token) {
        authService.setToken(response.token)
        navigate('/dashboard')
      } else {
        setGeneralError('Não foi possível obter o token de autenticação.')
      }
    } catch (err: any) {
      if (axios.isAxiosError(err)) {
        const apiError = err.response?.data?.message || err.response?.data?.error || 'Não foi possível conectar ao servidor. Verifique se o sistema está online.'
        setGeneralError(apiError)
      } else {
        setGeneralError('Ocorreu um erro ao realizar o login. Tente novamente.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell side="left">
          
          {/* Logo & Headline */}
          <div className="text-center space-y-3 mb-8">
            <div className="flex justify-center select-none">
              <Logo className="w-12 h-12" showText={false} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Acesse sua conta
            </h2>
            <p className="text-slate-500 text-sm max-w-xs mx-auto leading-relaxed">
              Organize suas economias pessoais e gerencie seus gastos diários.
            </p>
          </div>

          {/* General Error Alert */}
          {generalError && (
            <div className="mb-6 p-4 bg-negative-50 border border-rose-200 rounded-xl flex gap-3 text-negative-700" role="alert">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="text-xs font-semibold">
                <p className="font-semibold text-negative-700">Erro ao autenticar</p>
                <p className="text-negative-600 mt-0.5 leading-relaxed">{generalError}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            
            {/* Email Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center select-none">
                <label htmlFor="email" className="text-sm font-medium text-slate-700">
                  E-mail
                </label>
                {emailError && (
                  <span className="text-xs font-medium text-negative-600">
                    {emailError}
                  </span>
                )}
              </div>
              
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  disabled={isLoading}
                  placeholder="Seu e-mail cadastrado"
                  className={`input pl-10 pr-4 ${
                    emailError 
                      ? 'border-rose-300 focus:border-negative-600 focus:ring-rose-100' 
                      : ''
                  }`}
                  aria-invalid={emailError ? 'true' : 'false'}
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center select-none">
                <label htmlFor="password" className="text-sm font-medium text-slate-700">
                  Senha
                </label>
                {passwordError ? (
                  <span className="text-xs font-medium text-negative-600">
                    {passwordError}
                  </span>
                ) : (
                  <a 
                    href="#forgot" 
                    onClick={(e) => {
                      e.preventDefault()
                      setGeneralError('A recuperação de senha não está ativa neste momento.')
                    }}
                    className="text-sm font-medium text-slate-500 hover:text-slate-950 transition-colors"
                  >
                    Esqueceu?
                  </a>
                )}
              </div>
              
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={handlePasswordChange}
                  disabled={isLoading}
                  placeholder="Sua senha de acesso"
                  className={`input pl-10 pr-10 ${
                    passwordError 
                      ? 'border-rose-300 focus:border-negative-600 focus:ring-rose-100' 
                      : ''
                  }`}
                  aria-invalid={passwordError ? 'true' : 'false'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full py-3 text-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  <span>Autenticando...</span>
                </>
              ) : (
                <span>Entrar no Sistema</span>
              )}
            </button>

          </form>

          {/* Create Account Link */}
          <div className="pt-6 border-t border-slate-200 mt-6 text-center select-none">
            <p className="text-sm text-slate-500">
              Não tem uma conta?{' '}
              <Link 
                to="/register" 
                className="text-brand-600 hover:text-brand-700 font-semibold transition-colors ml-0.5"
              >
                Criar conta
              </Link>
            </p>
          </div>

    </AuthShell>
  )
}
