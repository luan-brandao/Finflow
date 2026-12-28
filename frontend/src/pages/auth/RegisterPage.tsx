import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, User as UserIcon, CheckCircle2 } from 'lucide-react'
import Logo from '../../components/Logo'
import AuthShell from '../../components/AuthShell'
import authService from '../../services/authService'
import axios from 'axios'

export default function RegisterPage() {
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const [nameError, setNameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [confirmPasswordError, setConfirmPasswordError] = useState('')
  const [generalError, setGeneralError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [isSubmitted, setIsSubmitted] = useState(false)

  const validateName = (val: string) => {
    if (!val.trim()) return 'O nome é obrigatório'
    if (val.trim().length < 2) {
      return 'O nome deve ter no mínimo 2 caracteres'
    }
    return ''
  }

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

  const validateConfirmPassword = (val: string, pass: string) => {
    if (!val) return 'A confirmação de senha é obrigatória'
    if (val !== pass) {
      return 'As senhas não coincidem'
    }
    return ''
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setName(value)
    if (isSubmitted) {
      setNameError(validateName(value))
    }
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
      setConfirmPasswordError(validateConfirmPassword(confirmPassword, value))
    }
  }

  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setConfirmPassword(value)
    if (isSubmitted) {
      setConfirmPasswordError(validateConfirmPassword(value, password))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitted(true)
    setGeneralError('')
    setSuccessMsg('')

    const nErr = validateName(name)
    const eErr = validateEmail(email)
    const pErr = validatePassword(password)
    const cpErr = validateConfirmPassword(confirmPassword, password)

    setNameError(nErr)
    setEmailError(eErr)
    setPasswordError(pErr)
    setConfirmPasswordError(cpErr)

    if (nErr || eErr || pErr || cpErr) {
      return
    }

    setIsLoading(true)

    try {
      await authService.register({
        name: name.trim(),
        email: email.trim(),
        password,
      })

      setSuccessMsg('Sua conta foi criada com sucesso! Redirecionando para o login...')
      setName('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
      setIsSubmitted(false)

      setTimeout(() => {
        navigate('/login')
      }, 2000)
    } catch (err: any) {
      if (axios.isAxiosError(err)) {
        const apiError = err.response?.data?.message || err.response?.data?.error || 'Não foi possível conectar ao servidor. Verifique se o sistema está online.'
        setGeneralError(apiError)
      } else {
        setGeneralError('Ocorreu um erro ao realizar o cadastro. Tente novamente.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell side="right">
          
          {/* Logo & Headline */}
          <div className="text-center space-y-3 mb-8">
            <div className="flex justify-center select-none">
              <Logo className="w-12 h-12" showText={false} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Criar sua conta
            </h2>
            <p className="text-slate-500 text-sm max-w-xs mx-auto leading-relaxed">
              Comece a organizar suas finanças hoje mesmo de forma simples e livre.
            </p>
          </div>

          {/* Success Box */}
          {successMsg && (
            <div className="mb-6 p-4 bg-positive-50 border border-emerald-200 rounded-xl flex gap-3 text-positive-700" role="alert">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-xs font-semibold">
                <p className="font-semibold text-positive-700">Conta Criada!</p>
                <p className="text-positive-600 mt-0.5 leading-relaxed">{successMsg}</p>
              </div>
            </div>
          )}

          {/* Error Box */}
          {generalError && (
            <div className="mb-6 p-4 bg-negative-50 border border-rose-200 rounded-xl flex gap-3 text-negative-700" role="alert">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="text-xs font-semibold">
                <p className="font-semibold text-negative-700">Erro ao cadastrar</p>
                <p className="text-negative-600 mt-0.5 leading-relaxed">{generalError}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-4.5" onSubmit={handleSubmit} noValidate>
            
            {/* Name Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center select-none">
                <label htmlFor="name" className="text-sm font-medium text-slate-700">
                  Nome completo
                </label>
                {nameError && (
                  <span className="text-xs font-medium text-negative-600">
                    {nameError}
                  </span>
                )}
              </div>
              
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
                  <UserIcon className="w-4 h-4" />
                </span>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={handleNameChange}
                  disabled={isLoading}
                  placeholder="Seu nome completo"
                  className={`input pl-10 pr-4 ${
                    nameError 
                      ? 'border-rose-300 focus:border-negative-600 focus:ring-rose-100' 
                      : ''
                  }`}
                  aria-invalid={nameError ? 'true' : 'false'}
                />
              </div>
            </div>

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
                  placeholder="Seu melhor e-mail"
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
                {passwordError && (
                  <span className="text-xs font-medium text-negative-600">
                    {passwordError}
                  </span>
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
                  placeholder="No mínimo 6 caracteres"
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

            {/* Confirm Password Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center select-none">
                <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                  Confirmar senha
                </label>
                {confirmPasswordError && (
                  <span className="text-xs font-medium text-negative-600">
                    {confirmPasswordError}
                  </span>
                )}
              </div>
              
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={handleConfirmPasswordChange}
                  disabled={isLoading}
                  placeholder="Digite sua senha novamente"
                  className={`input pl-10 pr-10 ${
                    confirmPasswordError 
                      ? 'border-rose-300 focus:border-negative-600 focus:ring-rose-100' 
                      : ''
                  }`}
                  aria-invalid={confirmPasswordError ? 'true' : 'false'}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  disabled={isLoading}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label={showConfirmPassword ? 'Esconder confirmação' : 'Mostrar confirmação'}
                >
                  {showConfirmPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            {/* Register Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full py-3 text-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  <span>Cadastrando...</span>
                </>
              ) : (
                <span>Criar minha conta</span>
              )}
            </button>

          </form>

          {/* Already have account link */}
          <div className="pt-6 border-t border-slate-200 mt-6 text-center select-none animate-fade-in">
            <p className="text-sm text-slate-500">
              Já tem uma conta?{' '}
              <Link 
                to="/login" 
                className="text-brand-600 hover:text-brand-700 font-semibold transition-colors ml-0.5"
              >
                Acessar conta
              </Link>
            </p>
          </div>

    </AuthShell>
  )
}
