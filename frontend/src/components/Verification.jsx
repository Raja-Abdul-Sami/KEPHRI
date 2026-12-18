
import { useEffect, useState } from 'react'
import {
  FileCheck2,
  Upload,
  ShieldCheck,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react'
import api from '../api/client'

export default function Verification() {
  const [documents, setDocuments] = useState([])
  const [documentId, setDocumentId] = useState('')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [documentsLoading, setDocumentsLoading] = useState(true)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false

    const fetchDocuments = async () => {
      try {
        const response = await api.get('/documents/', {
          params: {
            page: 1,
            page_size: 100,
          },
        })

        if (!cancelled) {
          // Include both REGISTERED and REVOKED documents.
          setDocuments(response.data.items || [])
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            typeof err.response?.data?.detail === 'string'
              ? err.response.data.detail
              : 'Unable to load documents.'
          )
        }
      } finally {
        if (!cancelled) {
          setDocumentsLoading(false)
        }
      }
    }

    fetchDocuments()

    return () => {
      cancelled = true
    }
  }, [])

  const selectedDocument = documents.find(
    (doc) => doc.id === documentId
  )

  const handleVerify = async (event) => {
    event.preventDefault()
    setError('')
    setResult(null)

    if (!documentId || !file) {
      setError('Please select a document and upload a PDF.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)

    try {
      setLoading(true)

      const response = await api.post(
        `/documents/${documentId}/verify`,
        formData
      )

      setResult(response.data.verification)
    } catch (err) {
      const detail = err.response?.data?.detail

      if (typeof detail === 'object' && detail !== null) {
        setResult({
          result: detail.verification_result || 'VERIFICATION_FAILED',
          verification_log_id: detail.verification_log_id,
          message: detail.message || 'Verification could not be completed.',
        })
      } else {
        setError(
          typeof detail === 'string'
            ? detail
            : 'Verification failed. Please check the backend connection.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  const isVerified = result?.result === 'VERIFIED'
  const isRevoked = result?.result === 'DOCUMENT_REVOKED'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">
          Document Verification
        </h1>
        <p className="mt-1 text-sm text-gray-400">
          Verify document integrity using SHA-256 fingerprinting and blockchain proof.
        </p>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#111318] p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/10 p-3">
            <FileCheck2 className="h-6 w-6 text-blue-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Verify a Document
            </h2>
            <p className="text-sm text-gray-400">
              Select a document and upload its PDF for verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleVerify} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Registered Document
            </label>

            <select
              value={documentId}
              onChange={(e) => {
                setDocumentId(e.target.value)
                setResult(null)
                setError('')
              }}
              disabled={documentsLoading}
              className="w-full rounded-lg border border-white/10 bg-[#191c23] px-4 py-3 text-white outline-none focus:border-blue-500"
            >
              <option value="">
                {documentsLoading ? 'Loading documents...' : 'Select a document'}
              </option>

              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title} — {doc.status}
                </option>
              ))}
            </select>

            {selectedDocument && (
              <div className={`mt-3 rounded-lg p-3 ${
                selectedDocument.status === 'REVOKED'
                  ? 'border border-red-500/20 bg-red-500/5'
                  : 'border border-emerald-500/20 bg-emerald-500/5'
              }`}>
                <div className="flex items-center gap-2">
                  {selectedDocument.status === 'REVOKED' ? (
                    <ShieldAlert size={16} className="text-red-400" />
                  ) : (
                    <ShieldCheck size={16} className="text-emerald-400" />
                  )}

                  <span className={`text-xs font-semibold ${
                    selectedDocument.status === 'REVOKED'
                      ? 'text-red-400'
                      : 'text-emerald-400'
                  }`}>
                    {selectedDocument.status}
                  </span>
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  {selectedDocument.status === 'REVOKED'
                    ? 'This document has been revoked. Verification should be rejected by the backend.'
                    : 'This document is currently registered and eligible for verification.'}
                </p>
              </div>
            )}

            {!documentsLoading && documents.length === 0 && (
              <p className="mt-2 text-sm text-gray-500">
                No documents are available.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Upload PDF for Verification
            </label>

            <label className="flex cursor-pointer flex-col items-center rounded-lg border border-dashed border-white/20 bg-[#191c23] px-5 py-8 text-center hover:border-blue-500">
              <Upload className="mb-3 h-8 w-8 text-gray-400" />

              <span className="text-sm text-gray-200">
                {file ? file.name : 'Click to select a PDF file'}
              </span>

              <span className="mt-1 text-xs text-gray-500">
                PDF files only
              </span>

              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null)
                  setResult(null)
                  setError('')
                }}
              />
            </label>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || documentsLoading || documents.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-5 w-5" />
            {loading ? 'Verifying Document...' : 'Verify Document'}
          </button>
        </form>
      </div>

      {result && (
        <div className={`rounded-xl border p-6 ${
          isVerified
            ? 'border-green-500/30 bg-green-500/5'
            : 'border-red-500/30 bg-red-500/5'
        }`}>
          <div className="mb-4 flex items-center gap-3">
            {isVerified ? (
              <ShieldCheck className="h-8 w-8 text-green-400" />
            ) : (
              <AlertCircle className="h-8 w-8 text-red-400" />
            )}

            <div>
              <h2 className={`text-lg font-bold ${
                isVerified ? 'text-green-400' : 'text-red-400'
              }`}>
                {isVerified
                  ? 'Document Verified'
                  : isRevoked
                    ? 'Document Revoked — Verification Rejected'
                    : 'Verification Failed'}
              </h2>

              <p className="text-sm text-gray-400">
                {result.message || `Result: ${result.result}`}
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
            <p className="text-gray-300">
              Result: <strong>{result.result}</strong>
            </p>

            {result.blockchain_status && (
              <p className="text-gray-300">
                Blockchain Status: <strong>{result.blockchain_status}</strong>
              </p>
            )}

            {result.submitted_hash && (
              <div>
                <p className="text-gray-400">Submitted SHA-256:</p>
                <p className="break-all font-mono text-xs text-gray-300">
                  {result.submitted_hash}
                </p>
              </div>
            )}

            {result.registered_hash && (
              <div>
                <p className="text-gray-400">Registered SHA-256:</p>
                <p className="break-all font-mono text-xs text-gray-300">
                  {result.registered_hash}
                </p>
              </div>
            )}

            {result.verification_log_id && (
              <p className="break-all text-gray-400">
                Verification Log ID: {result.verification_log_id}
              </p>
            )}

            {result.verified_at && (
              <p className="text-gray-400">
                Verified At: {new Date(result.verified_at).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
