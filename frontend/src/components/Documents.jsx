
import { useEffect, useState } from 'react'
import {
  Search,
  Plus,
  FileText,
  Eye,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
  Files,
} from 'lucide-react'
import api from '../api/client'

function Documents({ onViewDetails, onRegister }) {
  const [documents, setDocuments] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    total: 0,
    total_pages: 0,
    page_size: 10,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const fetchDocuments = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await api.get('/documents/', {
          params: {
            page,
            page_size: 10,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(status ? { document_status: status } : {}),
          },
        })

        if (!cancelled) {
          setDocuments(response.data.items || [])
          setPagination({
            total: response.data.total || 0,
            total_pages: response.data.total_pages || 0,
            page_size: response.data.page_size || 10,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.detail ||
            'Unable to load documents. Please try again.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchDocuments()

    return () => {
      cancelled = true
    }
  }, [page, search, status])

  const handleSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  const handleStatusChange = (value) => {
    setStatus(value)
    setPage(1)
  }

  const formatDate = (date) => {
    if (!date) return 'N/A'

    return new Date(date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <div>
      {/* Page Heading */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Document Registry
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Browse and inspect documents registered in your organization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#10141d] px-4 py-3">
            <Files size={18} className="text-red-400" />
            <span className="text-sm text-slate-400">Total records:</span>
            <span className="font-semibold text-white">{pagination.total}</span>
          </div>

          <button
            onClick={onRegister}
            className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-500"
          >
            <Plus size={17} />
            Register Document
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#10141d] p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search documents by title or filename..."
            className="w-full rounded-lg border border-white/10 bg-[#090b10] py-3 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-red-500/50"
          />
        </div>

        <div className="relative sm:w-52">
          <Filter
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <select
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="w-full appearance-none rounded-lg border border-white/10 bg-[#090b10] py-3 pl-10 pr-4 text-sm text-slate-300 outline-none focus:border-red-500/50"
          >
            <option value="">All statuses</option>
            <option value="REGISTERED">Registered</option>
            <option value="REVOKED">Revoked</option>
          </select>
        </div>

        <button
          onClick={() => {
            setSearch('')
            setStatus('')
            setPage(1)
          }}
          title="Reset filters"
          className="flex items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-3 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <RefreshCw size={16} />
          Reset
        </button>
      </div>

      {/* Document Table */}
      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141d]">
        <div className="border-b border-white/[0.08] p-5">
          <h2 className="font-semibold text-white">All Documents</h2>
          <p className="mt-1 text-xs text-slate-500">
            Organization-scoped document records
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-white/[0.02] text-xs text-slate-500">
              <tr>
                <th className="px-5 py-4 font-medium">DOCUMENT</th>
                <th className="px-5 py-4 font-medium">FILENAME</th>
                <th className="px-5 py-4 font-medium">REGISTERED</th>
                <th className="px-5 py-4 font-medium">STATUS</th>
                <th className="px-5 py-4 text-right font-medium">ACTION</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06]">
              {loading && (
                <tr>
                  <td colSpan="5" className="px-5 py-14 text-center text-slate-400">
                    Loading documents...
                  </td>
                </tr>
              )}

              {!loading && error && (
                <tr>
                  <td colSpan="5" className="px-5 py-14 text-center text-red-400">
                    {error}
                  </td>
                </tr>
              )}

              {!loading && !error && documents.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-5 py-14 text-center">
                    <FileText size={30} className="mx-auto mb-3 text-slate-600" />
                    <p className="text-sm text-slate-400">
                      No documents match your search.
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Try changing your search or filters.
                    </p>
                  </td>
                </tr>
              )}

              {!loading && !error && documents.map((doc) => (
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
                        <p className="max-w-[220px] truncate font-medium text-slate-200">
                          {doc.title}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">
                          {doc.id.slice(0, 8)}...{doc.id.slice(-4)}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="max-w-[200px] truncate px-5 py-4 text-xs text-slate-400">
                    {doc.original_filename || 'N/A'}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                    {formatDate(doc.registered_at)}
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
                      onClick={() => onViewDetails(doc.id)}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Eye size={15} />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col justify-between gap-3 border-t border-white/[0.08] p-4 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Page {page} of {Math.max(pagination.total_pages, 1)}
            {' · '}
            {pagination.total} total records
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft size={15} />
              Previous
            </button>

            <button
              disabled={page >= pagination.total_pages || loading || pagination.total_pages === 0}
              onClick={() => setPage((current) => current + 1)}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Documents
