import Verification from './components/Verification'
import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  LayoutDashboard,
  Files,
  FileCheck2,
  History,
  Users,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  MoreHorizontal,
  FileText,
  ShieldAlert,
  Activity,
  LockKeyhole,
  Menu,
  LogOut,
} from 'lucide-react'

import Login from './Login'
import api from './api/client'
import useDashboard from './hooks/useDashboard'
import DocumentDetails from './components/DocumentDetails'
import Documents from './components/Documents'
import RegisterDocument from './components/RegisterDocument'

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Documents', icon: Files },
  { name: 'Verification', icon: FileCheck2 },
  { name: 'Audit History', icon: History },
  { name: 'User Management', icon: Users },
]

function App() {
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [activePage, setActivePage] = useState('Dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [selectedDocumentId, setSelectedDocumentId] = useState(null)
  const [isRegisteringDocument, setIsRegisteringDocument] = useState(false)
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0)

  const {
    documents,
    total,
    activeCount,
    revokedCount,
    loading: documentsLoading,
    error: documentsError,
  } = useDashboard(
  !!user && !checkingSession,
  dashboardRefreshKey
)

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('kephri_token')

      if (!token) {
        setCheckingSession(false)
        return
      }

      try {
        const response = await api.get('/auth/me')
        setUser(response.data)
      } catch {
        localStorage.removeItem('kephri_token')
      } finally {
        setCheckingSession(false)
      }
    }

    verifySession()
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('kephri_token')
    setUser(null)
    setActivePage('Dashboard')
    setSelectedDocumentId(null)
  }

  const handleNavigation = (page) => {
    setActivePage(page)
    setSelectedDocumentId(null)
    setIsRegisteringDocument(false)
    setSidebarOpen(false)
  }

  const handleStartRegistration = () => {
    setSelectedDocumentId(null)
    setIsRegisteringDocument(true)
    setSidebarOpen(false)
  }

  const handleCancelRegistration = () => {
    setIsRegisteringDocument(false)
    setActivePage('Documents')
  }

  const handleRegistrationComplete = () => {
    setDashboardRefreshKey((previous) => previous + 1)
  }

  const handleViewDetails = (documentId) => {
    setSelectedDocumentId(documentId)
    setSidebarOpen(false)
  }

  const handleDocumentBack = () => {
    setSelectedDocumentId(null)
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090b10] text-slate-400">
        <div className="text-center">
          <ShieldCheck size={38} className="mx-auto mb-3 animate-pulse text-red-500" />
          <p className="text-sm">Verifying secure session...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Login onLogin={setUser} />
  }

  const stats = [
    {
      title: 'Total Documents',
      value: documentsLoading ? '...' : total,
      change: 'In your organization',
      icon: Files,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      title: 'Active Documents',
      value: documentsLoading ? '...' : activeCount,
      change: 'Currently registered',
      icon: ShieldCheck,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10',
    },
    {
      title: 'Revoked Documents',
      value: documentsLoading ? '...' : revokedCount,
      change: 'Access invalidated',
      icon: ShieldAlert,
      color: 'text-red-400',
      bg: 'bg-red-500/10',
    },
    {
      title: 'Loaded Records',
      value: documentsLoading ? '...' : documents.length,
      change: 'Records retrieved from API',
      icon: Users,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10',
    },
  ]

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-200">
      <div className="flex min-h-screen">

        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-white/10 bg-[#0d1017] transition-transform duration-200 lg:static lg:translate-x-0`}
        >
          <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/15 text-red-500">
              <ShieldCheck size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-[0.2em] text-white">
                KEPHRI
              </h1>
              <p className="text-[10px] tracking-[0.22em] text-slate-500">
                DOCUMENT SECURITY
              </p>
            </div>
          </div>

          <div className="px-4 py-7">
            <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
              WORKSPACE
            </p>

            <nav className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon
                const selected =
                  activePage === item.name && !selectedDocumentId

                return (
                  <button
                    key={item.name}
                    onClick={() => handleNavigation(item.name)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                      selected
                        ? 'border border-red-500/20 bg-red-500/10 text-red-400'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon size={18} />
                    {item.name}
                    {selected && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-red-500" />
                    )}
                  </button>
                )
              })}
            </nav>

            <p className="mb-3 mt-10 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
              SYSTEM
            </p>

            <button
              onClick={() => handleNavigation('Settings')}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm ${
                activePage === 'Settings' && !selectedDocumentId
                  ? 'bg-red-500/10 text-red-400'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Settings size={18} />
              Settings
            </button>
          </div>

          <div className="mt-auto border-t border-white/10 p-4">
            <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600/20 text-sm font-bold text-red-400">
                {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {user.full_name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {user.roles?.join(', ')}
                </p>
              </div>

              <button
                onClick={handleLogout}
                title="Logout"
                className="text-slate-500 hover:text-red-400"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1">

          {/* Header */}
          <header className="flex h-20 items-center justify-between border-b border-white/10 px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"
              >
                <Menu size={21} />
              </button>

              <div>
                <p className="text-xs text-slate-500">
                  Workspace / {selectedDocumentId ? 'Documents' : activePage}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {selectedDocumentId ? 'Document Details' : activePage}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-5">
              <button className="hidden rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-slate-400 hover:text-white sm:block">
                <Search size={18} />
              </button>

              <button className="relative rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-slate-400 hover:text-white">
                <Bell size={18} />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-red-500" />
              </button>

              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-white">
                  {user.full_name}
                </p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <div className="mx-auto max-w-[1600px] p-5 sm:p-8">

                        {selectedDocumentId ? (
              <DocumentDetails
                documentId={selectedDocumentId}
                onBack={handleDocumentBack}
              />
            ) : isRegisteringDocument ? (
              <RegisterDocument
                onCancel={handleCancelRegistration}
                onRegistered={handleRegistrationComplete}
              />
            ) : activePage === 'Documents' ? (
              <Documents
                onViewDetails={handleViewDetails}
                onRegister={handleStartRegistration}
              />
            ) : activePage === 'Dashboard' ? (
              <>
                {/* Dashboard Heading */}
                <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="text-xs font-medium tracking-wider text-emerald-400">
                        SYSTEM OPERATIONAL
                      </span>
                    </div>

                    <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      Security Overview
                    </h1>

                    <p className="mt-2 text-sm text-slate-400">
                      Monitor documents, verification activity and system integrity.
                    </p>
                  </div>

                  <button
                    onClick={handleStartRegistration}
                    className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/30 transition hover:bg-red-500"
                  >
                    <Plus size={18} />
                    Register Document
                  </button>
                </div>

                {/* Statistics */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {stats.map((stat) => {
                    const Icon = stat.icon

                    return (
                      <div
                        key={stat.title}
                        className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5 transition hover:border-white/15"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-slate-400">
                            {stat.title}
                          </p>

                          <div className={`rounded-lg p-2.5 ${stat.bg} ${stat.color}`}>
                            <Icon size={19} />
                          </div>
                        </div>

                        <p className="mt-5 text-3xl font-bold tracking-tight text-white">
                          {stat.value}
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                          {stat.change}
                        </p>
                      </div>
                    )
                  })}
                </div>

                {/* Recent Documents and System Status */}
                <div className="mt-7 grid gap-5 xl:grid-cols-3">
                  <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141d] xl:col-span-2">

                    <div className="flex items-center justify-between border-b border-white/[0.08] p-5">
                      <div>
                        <h3 className="font-semibold text-white">
                          Recent Documents
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Latest registered records
                        </p>
                      </div>

                      <button
                        onClick={() => handleNavigation('Documents')}
                        className="flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300"
                      >
                        View all <ArrowUpRight size={14} />
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[580px] text-left text-sm">
                        <thead className="bg-white/[0.02] text-xs text-slate-500">
                          <tr>
                            <th className="px-5 py-4 font-medium">DOCUMENT</th>
                            <th className="px-5 py-4 font-medium">DATE</th>
                            <th className="px-5 py-4 font-medium">STATUS</th>
                            <th className="px-5 py-4 font-medium"></th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-white/[0.06]">
                          {documentsLoading && (
                            <tr>
                              <td colSpan="4" className="px-5 py-10 text-center text-sm text-slate-400">
                                Loading organization documents...
                              </td>
                            </tr>
                          )}

                          {!documentsLoading && documentsError && (
                            <tr>
                              <td colSpan="4" className="px-5 py-10 text-center text-sm text-red-400">
                                {documentsError}
                              </td>
                            </tr>
                          )}

                          {!documentsLoading && !documentsError && documents.length === 0 && (
                            <tr>
                              <td colSpan="4" className="px-5 py-10 text-center text-sm text-slate-400">
                                No documents found in this organization.
                              </td>
                            </tr>
                          )}

                          {!documentsLoading && !documentsError && documents.map((doc) => (
                            <tr
                              key={doc.id}
                              className="transition hover:bg-white/[0.025]"
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="rounded-lg bg-red-500/10 p-2 text-red-400">
                                    <FileText size={18} />
                                  </div>

                                  <div>
                                    <p className="max-w-[230px] truncate text-sm font-medium text-slate-200">
                                      {doc.title}
                                    </p>

                                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                                      {doc.id.slice(0, 8)}...{doc.id.slice(-4)}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                                {doc.registered_at
                                  ? new Date(doc.registered_at).toLocaleDateString()
                                  : 'N/A'}
                              </td>

                              <td className="px-5 py-4">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                                    doc.status === 'REGISTERED'
                                      ? 'bg-emerald-500/10 text-emerald-400'
                                      : 'bg-red-500/10 text-red-400'
                                  }`}
                                >
                                  {doc.status}
                                </span>
                              </td>

                              <td className="px-5 py-4 text-right">
                                <button
                                  title="View document details"
                                  onClick={() => handleViewDetails(doc.id)}
                                  className="text-slate-500 hover:text-white"
                                >
                                  <MoreHorizontal size={18} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* System Status */}
                  <section className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-white">
                          System Status
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Infrastructure overview
                        </p>
                      </div>

                      <Activity size={19} className="text-emerald-400" />
                    </div>

                    <div className="mt-6 space-y-5">
                      {[
                        { name: 'Backend API', detail: 'FastAPI service' },
                        { name: 'Database', detail: 'PostgreSQL 18' },
                        { name: 'Blockchain', detail: 'Local Hardhat Network' },
                        { name: 'Authentication', detail: 'JWT security' },
                      ].map((service) => (
                        <div
                          key={service.name}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3">
                            <div className="rounded-lg bg-white/[0.04] p-2 text-slate-400">
                              {service.name === 'Database'
                                ? <Files size={17} />
                                : service.name === 'Authentication'
                                  ? <LockKeyhole size={17} />
                                  : service.name === 'Blockchain'
                                    ? <ShieldCheck size={17} />
                                    : <Activity size={17} />}
                            </div>

                            <div>
                              <p className="text-sm font-medium text-slate-200">
                                {service.name}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-500">
                                {service.detail}
                              </p>
                            </div>
                          </div>

                          <span className="whitespace-nowrap text-[10px] font-medium text-emerald-400">
                            ● Connected
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-7 rounded-lg border border-emerald-500/10 bg-emerald-500/[0.04] p-4">
                      <div className="flex items-center gap-2 text-emerald-400">
                        <ShieldCheck size={17} />
                        <span className="text-xs font-semibold">
                          Security Monitoring
                        </span>
                      </div>

                      <p className="mt-2 text-xs leading-5 text-slate-400">
                        Your workspace security overview is ready.
                      </p>
                    </div>
                  </section>
                </div>

                {/* Footer */}
                <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-white/[0.08] pt-5 text-[11px] text-slate-600 sm:flex-row">
                  <p>KEPHRI Document Security System</p>
                  <p>Advanced Database Management Systems Project · 2026</p>
                </footer>
              </>
            ) : activePage === 'Verification' ? (
                <Verification />
            ) : (
              <div className="rounded-xl border border-white/[0.08] bg-[#10141d] p-10 text-center">
                <Settings size={32} className="mx-auto mb-4 text-slate-500" />
                <h2 className="text-lg font-semibold text-white">
                  {activePage}
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  This section is not implemented yet.
                </p>
              </div>
            )}

          </div>
        </main>
      </div>
    </div>
  )
}

export default App
