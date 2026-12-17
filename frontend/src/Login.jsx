
import { useState } from 'react'
import { ShieldCheck, LockKeyhole, Mail, Eye, EyeOff, ArrowRight } from 'lucide-react'
import api from './api/client'

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await api.post('/auth/login', {
        email,
        password,
      })

      localStorage.setItem('kephri_token', response.data.access_token)

      const userResponse = await api.get('/auth/me')
      onLogin(userResponse.data)
    } catch (err) {
      localStorage.removeItem('kephri_token')
      setError(
        err.response?.data?.detail || 'Unable to sign in. Check your credentials or backend connection.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090b10] px-5 py-10 text-slate-200">
      <div className="w-full max-w-md">
        <div className="mb-9 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10 text-red-500 shadow-lg shadow-red-950/20">
            <ShieldCheck size={34} />
          </div>
          <h1 className="mt-5 text-3xl font-bold tracking-[0.2em] text-white">KEPHRI</h1>
          <p className="mt-2 text-xs tracking-[0.25em] text-slate-500">DOCUMENT SECURITY SYSTEM</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#10141d] p-7 shadow-2xl shadow-black/30 sm:p-9">
          <h2 className="text-xl font-semibold text-white">Welcome back</h2>
          <p className="mt-2 text-sm text-slate-400">
            Sign in to access your secure workspace.
          </p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">Email address</label>
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#090b10] px-3 focus-within:border-red-500/60">
                <Mail size={17} className="text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-600"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">Password</label>
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#090b10] px-3 focus-within:border-red-500/60">
                <LockKeyhole size={17} className="text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-500 hover:text-white"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="mt-7 flex items-center justify-center gap-2 border-t border-white/[0.08] pt-6 text-xs text-slate-500">
            <LockKeyhole size={13} />
            Protected by secure JWT authentication
          </div>
        </div>

        <p className="mt-7 text-center text-[11px] text-slate-600">
          KEPHRI · Advanced Document Integrity & Verification
        </p>
      </div>
    </div>
  )
}

export default Login
