
import axios from 'axios'

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kephri_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  // Let the browser generate the multipart boundary for uploaded files.
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }

  return config
})

export default api
