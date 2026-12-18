
import { useEffect, useState } from 'react'
import api from '../api/client'

function useDashboard(enabled = false, refreshKey = 0) {
  const [documents, setDocuments] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) {
      setDocuments([])
      setTotal(0)
      setLoading(false)
      setError('')
      return
    }

    let cancelled = false

    const fetchDocuments = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/documents/', {
          params: {
            page: 1,
            page_size: 10,
          },
        })

        if (!cancelled) {
          setDocuments(response.data.items || [])
          setTotal(response.data.total || 0)
        }
      } catch (err) {
        if (!cancelled) {
          setDocuments([])
          setTotal(0)
          setError(
            err.response?.data?.detail ||
            'Unable to load dashboard documents.'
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
  }, [enabled, refreshKey])

  const activeCount = documents.filter(
    (doc) => doc.status === 'REGISTERED'
  ).length

  const revokedCount = documents.filter(
    (doc) => doc.status === 'REVOKED'
  ).length

  return {
    documents,
    total,
    activeCount,
    revokedCount,
    loading,
    error,
  }
}

export default useDashboard
