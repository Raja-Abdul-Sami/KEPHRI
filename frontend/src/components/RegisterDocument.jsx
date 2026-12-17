
import { useState } from 'react'
import {
  ArrowLeft,
  FileText,
  UploadCloud,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  X,
} from 'lucide-react'
import api from '../api/client'

export default function RegisterDocument({ onCancel, onRegistered }) {
  const [title, setTitle] = useState('')
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const handleFile = (selectedFile) => {
    setError('')
    setResult(null)

    if (!selectedFile) return

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF documents are supported.')
      return
    }

    setFile(selectedFile)

    if (!title.trim()) {
      setTitle(selectedFile.name.replace(/\.pdf$/i, ''))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('Please enter a document title.')
      return
    }

    if (!file) {
      setError('Please select a PDF document.')
      return
    }

    const formData = new FormData()
    formData.append('title', title.trim())
    formData.append('file', file)

    setLoading(true)

    try {
      const response = await api.post('/documents/register', formData)

      setResult(response.data)

      if (onRegistered) {
        onRegistered(response.data)
      }
    } catch (err) {
      const detail = err.response?.data?.detail

      setError(
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((item) => item.msg).join(', ')
            : 'Document registration failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const copyHash = async () => {
    if (!result?.sha256_hash) return

    try {
      await navigator.clipboard.writeText(result.sha256_hash)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Could not copy the fingerprint.')
    }
  }

  if (result) {
    return (
      <div className="space-y-6">
        <button
          onClick={onCancel}
          className="flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <div className="rounded-2xl border border-emerald-500/20 bg-[#111] p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
            <CheckCircle2 size={34} className="text-emerald-400" />
          </div>

          <div className="mt-5 text-center">
            <h2 className="text-2xl font-semibold text-white">
              Document Registered
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              The registration request was accepted by the server.
            </p>
          </div>

          <div className="mt-8 space-y-4 rounded-xl border border-white/10 bg-black/20 p-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500">
                Document title
              </p>
              <p className="mt-1 break-words text-sm text-white">
                {result.title}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500">
                Document ID
              </p>
              <p className="mt-1 break-all font-mono text-xs text-gray-300">
                {result.id}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-wider text-gray-500">
                  SHA-256 fingerprint
                </p>
                <button
                  onClick={copyHash}
                  className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                >
                  <Copy size={13} />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-2 break-all font-mono text-xs leading-6 text-gray-300">
                {result.sha256_hash}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <p className="mt-1 text-sm font-medium text-emerald-400">
                  {result.status || 'REGISTERED'}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Blockchain block</p>
                <p className="mt-1 text-sm text-white">
                  {result.blockchain_block_number ?? 'Pending / unavailable'}
                </p>
              </div>
            </div>

            {result.blockchain_tx_hash && (
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-gray-500">
                  Blockchain transaction
                </p>
                <p className="mt-1 break-all font-mono text-xs text-gray-300">
                  {result.blockchain_tx_hash}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-500/10 bg-emerald-500/5 p-4">
            <ShieldCheck size={19} className="mt-0.5 shrink-0 text-emerald-400" />
            <p className="text-xs leading-5 text-gray-300">
              KEPHRI has generated a SHA-256 fingerprint and processed the
              registration request. Check the blockchain transaction details
              above to confirm the on-chain proof.
            </p>
          </div>

          <button
            onClick={onCancel}
            className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-700"
          >
            Return to Documents
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <button
        onClick={onCancel}
        className="flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <div>
        <h2 className="text-2xl font-semibold text-white">
          Register Document
        </h2>
        <p className="mt-2 text-sm text-gray-400">
          Upload a PDF to generate its digital fingerprint and register its
          proof through the KEPHRI system.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl border border-white/10 bg-[#111] p-6">
          <label className="mb-2 block text-sm font-medium text-gray-300">
            Document title
          </label>

          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Academic Transcript 2026"
            className="w-full rounded-lg border border-white/10 bg-[#191919] px-4 py-3 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-red-500"
          />

          <p className="mt-2 text-xs text-gray-500">
            Give this document a recognizable name.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111] p-6">
          <label className="mb-3 block text-sm font-medium text-gray-300">
            Upload PDF document
          </label>

          <label
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              handleFile(event.dataTransfer.files?.[0])
            }}
            className={`flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              dragging
                ? 'border-red-500 bg-red-500/5'
                : 'border-white/15 bg-[#191919] hover:border-red-500/60'
            }`}
          >
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />

            {file ? (
              <>
                <FileText size={38} className="text-red-400" />
                <p className="mt-4 max-w-full break-all text-sm font-medium text-white">
                  {file.name}
                </p>
                <p className="mt-2 text-xs text-gray-500">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
                <span className="mt-3 text-xs text-red-400">
                  Choose another file
                </span>
              </>
            ) : (
              <>
                <UploadCloud size={40} className="text-gray-500" />
                <p className="mt-4 text-sm font-medium text-white">
                  Drop your PDF here or browse
                </p>
                <p className="mt-2 text-xs text-gray-500">
                  PDF files only
                </p>
              </>
            )}
          </label>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/5 p-4">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
            <p className="text-sm text-red-300">{error}</p>
          </div>
        )}

        <div className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#111] p-4">
          <ShieldCheck size={19} className="mt-0.5 shrink-0 text-red-400" />
          <p className="text-xs leading-5 text-gray-400">
            KEPHRI stores the document and its SHA-256 fingerprint in the
            database. Blockchain registration records proof metadata and the
            fingerprint, not the original PDF file.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading || !file || !title.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Registering document...
            </>
          ) : (
            <>
              <ShieldCheck size={17} />
              Register Document
            </>
          )}
        </button>
      </form>
    </div>
  )
}
