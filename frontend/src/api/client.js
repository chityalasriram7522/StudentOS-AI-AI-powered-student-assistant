import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const TOKEN_KEY = 'studentos_token'

let memoryToken = localStorage.getItem(TOKEN_KEY) || null
let onUnauthorizedCallback = null

export function setAuthToken(token) {
  memoryToken = token
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export function getAuthToken() {
  return memoryToken || localStorage.getItem(TOKEN_KEY)
}

export function registerUnauthorizedHandler(cb) {
  onUnauthorizedCallback = cb
}

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 60000,
})

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      setAuthToken(null)
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback()
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
