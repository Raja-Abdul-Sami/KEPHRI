
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Copy,
  Check,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Hash,
  Blocks,
  CalendarDays,
  User,
  HardDrive,
  RefreshCw,
  Clock,
} from 'lucide-react'
import api from '../api/client'

function DocumentDetails({ documentId, onBack }) {
  const [document, setDocument] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  const [revocationReason, setRevocationReason] = useState('')
  const [revoking, setRevoking] = useState(false)
  const [revocationMessage, setRevocationMessage] = useState('')
  const [revocationError, setRevocationError] = useState('')

  useEffect(() => {
    let cancelled = false

    const loadDetails = async () => {
      try {
        setLoading(true)
        setError('')

        const [documentResponse, historyResponse] = await Promise.all([
          api.get(`/documents/${documentId}`),
          api.get(`/documents/${documentId}/history`, {
            params: { page: 1, page_size: 10 },
          }),
        ])

        if (!cancelled) {
          setDocument(documentResponse.data)
          setHistory(historyResponse.data.items || [])
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            typeof err.response?.data?.detail === 'string'
              ? err.response.data.detail
              : 'Unable to load document details.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadDetails()

    return () => {
      cancelled = true
    }
  }, [documentId])

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      setError('Unable to copy. Please check browser permissions.')
    }
  }

  const formatDate = (value) => {
    if (!value) return 'Not available'
    return new Date(value).toLocaleString()
  }

  const formatSize = (bytes) => {
    if (!bytes) return '0 Bytes'
    return `${(bytes / 1024).toFixed(2)} KB`
  }

  const handleRevoke = async () => {
    const reason = revocationReason.trim()

    if (!reason) {
      setRevocationError('Please provide a revocation reason.')
      return
    }

    if (reason.length > 2000) {
      setRevocationError('Revocation reason cannot exceed 2000 characters.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to revoke "${document.title}"? This action cannot be undone.`
    )

    if (!confirmed) return

    try {
      setRevoking(true)
      setRevocationError('')
      setRevocationMessage('')

      const formData = new FormData()
      formData.append('reason', reason)

      const response = await api.post(
        `/documents/${documentId}/revoke`,
        formData
      )

      setRevocationMessage(
        response.data.message || 'Document revoked successfully.'
      )

      setRevocationReason('')

      const [documentResponse, historyResponse] = await Promise.all([
        api.get(`/documents/${documentId}`),
        api.get(`/documents/${documentId}/history`, {
          params: { page: 1, page_size: 10 },
        }),
      ])

      setDocument(documentResponse.data)
      setHistory(historyResponse.data.items || [])
    } catch (err) {
      setRevocationError(
        typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : typeof err.response?.data?.detail?.message === 'string'
            ? err.response.data.detail.message
            : 'Document revocation failed.'
      )
    } finally {
      setRevoking(false)
    }
  }

  const InfoRow = ({ label, value, copy = false }) => (
    <div className="flex flex-col gap-2 border-b border-white/[0.06] py-4 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs text-slate-500">{label}</span>

      <div className="flex min-w-0 items-center gap-2 sm:max-w-[70%]">
        <span className="break-all text-xs text-slate-300">
          {value || 'Not available'}
        </span>

        {copy && value && (
          <button
            onClick={() => copyValue(value, label)}
            className="shrink-0 text-slate-500 hover:text-red-400"
            title={`Copy ${label}`}
          >
            {copied === label ? <Check size={15} /> : <Copy size={15} />}
          </button>
        )}
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-slate-400">
        <RefreshCw className="mr-3 animate-spin" size={20} />
        Loading document details...
      </div>
    )
  }

  if (error || !document) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6">
        <p className="text-sm text-red-400">
          {error || 'Document not found.'}
        </p>

        <button
          onClick={onBack}
          className="mt-4 text-sm text-slate-300 hover:text-white"
        >
          Go back
        </button>
      </div>
    )
  }

  const revoked = document.status === 'REVOKED'

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to Documents
      </button>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-red-500/10 p-3 text-red-400">
              <FileText size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold text-white">
                {document.title}
              </h1>

              <p className="mt-1 text-xs text-slate-500">
                Document Details
              </p>
            </div>
          </div>
        </div>

        <span
          className={`flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
            revoked
              ? 'bg-red-500/10 text-red-400'
              : 'bg-emerald-500/10 text-emerald-400'
          }`}
        >
          {revoked ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />}
          {document.status}
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5">
          <div className="mb-2 flex items-center gap-2">
            <FileText size={18} className="text-red-400" />
            <h2 className="font-semibold text-white">
              Document Information
            </h2>
          </div>

          <InfoRow label="Document ID" value={document.id} copy />
          <InfoRow label="Original Filename" value={document.original_filename} />
          <InfoRow label="MIME Type" value={document.mime_type} />
          <InfoRow label="File Size" value={formatSize(document.file_size_bytes)} />
          <InfoRow label="Organization ID" value={document.organization_id} copy />
          <InfoRow label="Issuer ID" value={document.issuer_id} copy />
          <InfoRow label="Registered At" value={formatDate(document.registered_at)} />
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5">
          <div className="mb-2 flex items-center gap-2">
            <Hash size={18} className="text-red-400" />
            <h2 className="font-semibold text-white">
              Integrity Fingerprint
            </h2>
          </div>

          <p className="mt-5 text-xs text-slate-500">SHA-256 HASH</p>

          <div className="mt-3 rounded-lg border border-white/[0.08] bg-black/20 p-4">
            <p className="break-all font-mono text-xs leading-6 text-slate-300">
              {document.sha256_hash}
            </p>

            <button
              onClick={() => copyValue(document.sha256_hash, 'SHA-256')}
              className="mt-3 flex items-center gap-2 text-xs text-red-400 hover:text-red-300"
            >
              {copied === 'SHA-256' ? <Check size={14} /> : <Copy size={14} />}
              {copied === 'SHA-256' ? 'Copied' : 'Copy fingerprint'}
            </button>
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-lg bg-emerald-500/[0.05] p-4">
            <ShieldCheck size={20} className="shrink-0 text-emerald-400" />

            <p className="text-xs leading-5 text-slate-400">
              This SHA-256 fingerprint uniquely represents the registered file contents.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5">
          <div className="mb-2 flex items-center gap-2">
            <Blocks size={18} className="text-red-400" />
            <h2 className="font-semibold text-white">
              Blockchain Proof
            </h2>
          </div>

          <InfoRow label="Chain ID" value={document.blockchain_chain_id} copy />
          <InfoRow label="Contract Address" value={document.blockchain_contract_address} copy />
          <InfoRow label="Block Number" value={document.blockchain_block_number} />
          <InfoRow label="Transaction Hash" value={document.blockchain_tx_hash} copy />
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#10141d] p-5">
          <div className="mb-2 flex items-center gap-2">
            <ShieldAlert size={18} className="text-red-400" />
            <h2 className="font-semibold text-white">
              Revocation Information
            </h2>
          </div>

          {revoked ? (
            <>
              <InfoRow label="Revoked At" value={formatDate(document.revoked_at)} />
              <InfoRow label="Revoked By" value={document.revoked_by} copy />
              <InfoRow label="Reason" value={document.revocation_reason} />

              <div className="mt-5 rounded-lg bg-red-500/[0.06] p-4">
                <p className="text-sm font-medium text-red-400">
                  Document Revoked
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-400">
                  This document is no longer considered active. Further verification attempts will be rejected.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="mt-5 rounded-lg bg-emerald-500/[0.05] p-4">
                <p className="text-sm text-emerald-400">
                  This document has not been revoked.
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Its registration remains active.
                </p>
              </div>

              <div className="mt-6 border-t border-white/[0.08] pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Revoke This Document
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Revocation permanently changes this document's status. Only System Administrators and Organization Administrators are authorized to perform this action.
                </p>

                <label
                  htmlFor="revocation-reason"
                  className="mt-5 block text-xs font-medium text-slate-400"
                >
                  Revocation Reason
                </label>

                <textarea
                  id="revocation-reason"
                  value={revocationReason}
                  onChange={(e) => setRevocationReason(e.target.value)}
                  placeholder="Explain why this document needs to be revoked..."
                  maxLength={2000}
                  rows={4}
                  disabled={revoking}
                  className="mt-2 w-full resize-y rounded-lg border border-white/[0.1] bg-black/20 p-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-red-500/50 disabled:opacity-50"
                />

                <p className="mt-1 text-right text-[11px] text-slate-600">
                  {revocationReason.length}/2000 characters
                </p>

                {revocationError && (
                  <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/[0.06] p-3">
                    <p className="text-xs leading-5 text-red-400">
                      {revocationError}
                    </p>
                  </div>
                )}

                <button
                  onClick={handleRevoke}
                  disabled={revoking || !revocationReason.trim()}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {revoking ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Revoking Document...
                    </>
                  ) : (
                    <>
                      <ShieldAlert size={16} />
                      Revoke Document
                    </>
                  )}
                </button>

                {revocationMessage && (
                  <div className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
                    <p className="text-xs leading-5 text-emerald-400">
                      {revocationMessage}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#10141d]">
        <div className="border-b border-white/[0.08] p-5">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-red-400" />
            <h2 className="font-semibold text-white">
              Verification History
            </h2>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            Latest verification attempts for this document
          </p>
        </div>

        {history.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No verification attempts recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-white/[0.02] text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-4">RESULT</th>
                  <th className="px-5 py-4">SOURCE</th>
                  <th className="px-5 py-4">SUBMITTED HASH</th>
                  <th className="px-5 py-4">DATE</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/[0.06]">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] ${
                          item.verification_result === 'MATCH'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {item.verification_result}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs text-slate-400">
                      {item.verification_source || 'N/A'}
                    </td>

                    <td className="max-w-[220px] truncate px-5 py-4 font-mono text-[10px] text-slate-400">
                      {item.submitted_hash}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                      {formatDate(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default DocumentDetails
