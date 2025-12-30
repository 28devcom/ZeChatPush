// frontend/src/utils/socket.js
// ✅ CORRIGIDO FINAL - Força WebSocket puro para evitar conflito com Webpack dev server
// Data: 2025-12-30

import { io } from 'socket.io-client'

/**
 * Determina a URL do servidor socket
 */
const getSocketURL = () => {
  const hostname = window.location.hostname
  const port = window.location.port

  console.log('🔍 Detectando ambiente Socket.io - hostname:', hostname, 'port:', port, 'url:', window.location.href)

  // ✅ PRIORIDADE 1: Exceção manual
  const envUrl = process.env.VUE_APP_WS_URL || process.env.VUE_APP_API_URL
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    const wsUrl = envUrl.replace(/\/$/, '') + '/socket.io'
    console.log('🔌 Socket: Usando VUE_APP_WS_URL (exceção) - envUrl:', envUrl, 'wsUrl:', wsUrl)
    return wsUrl
  }

  // ✅ PRIORIDADE 2: Acesso via Frontend-Dev (http://localhost:3000)
  if (hostname === 'localhost' && port === '3000') {
    const directUrl = 'http://localhost:3100/socket.io'
    console.log('🔌 Socket: Acesso Frontend-Dev → Backend Direto - frontend: http://localhost:3000, socket:', directUrl)
    return directUrl
  }

  // ✅ PRIORIDADE 3: Acesso via Nginx (http://localhost sem porta)
  const isViaNginx = (hostname === 'localhost' || hostname === '127.0.0.1') && (!port || port === '80' || port === '')

  if (isViaNginx) {
    const proxyUrl = window.location.origin + '/socket.io'
    console.log('🔌 Socket: Acesso via Nginx → Proxy Nginx - frontend:', window.location.origin, 'socket:', proxyUrl)
    return proxyUrl
  }

  // ✅ FALLBACK
  const fallback = window.location.origin + '/socket.io'
  console.warn('⚠️ Socket: Fallback - usando origin atual + /socket.io - fallback:', fallback)
  return fallback
}

/**
 * Função para extrair token JWT
 */
const getTokenForSocket = () => {
  try {
    const tokenItem = localStorage.getItem('token')
    if (!tokenItem) return null

    let token = null

    if (typeof tokenItem === 'string' && tokenItem.startsWith('"') && tokenItem.endsWith('"')) {
      token = JSON.parse(tokenItem)
    }

    if (!token && typeof tokenItem === 'string') {
      const parts = tokenItem.split('.')
      if (parts.length === 3) token = tokenItem
    }

    if (!token && typeof tokenItem === 'object') {
      token = tokenItem.token || tokenItem.access_token
    }

    if (!token) return null

    console.log(
      '✅ Token extraído com sucesso - tipo:',
      typeof token,
      'comprimento:',
      token.length,
      'valido_jwt:',
      token.split('.').length === 3
    )

    return token
  } catch (error) {
    console.error('❌ Erro ao extrair token:', error)
    return null
  }
}

/**
 * Factory para criar socket.io
 * ✅ CORRIGIDO: Força WebSocket puro para evitar conflito com Webpack dev server
 */
export const socketIO = () => {
  const isDev = process.env.NODE_ENV === 'development' || process.env.DEV
  const socketUrl = getSocketURL()
  const token = getTokenForSocket()

  console.log(
    '🔌 Socket inicializando - url:',
    socketUrl,
    'hostname:',
    window.location.hostname,
    'port:',
    window.location.port,
    'temToken:',
    !!token,
    'modo:',
    isDev
  )

  return io(socketUrl, {
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
    autoConnect: true,
    transports: ['websocket'],
    withCredentials: true,
    auth: {
      token: token
    }
  })
}

const socket = socketIO()

// ============================================
// LISTENERS
// ============================================

socket.on('connect', () => {
  console.log(
    '✅ Socket conectado com sucesso! - id:',
    socket.id,
    'conectado:',
    socket.connected,
    'timestamp:',
    new Date().toISOString()
  )
})

socket.on('disconnect', (reason) => {
  console.warn('⚠️ Socket desconectado - motivo:', reason, 'timestamp:', new Date().toISOString())
})

socket.on('connect_error', (error) => {
  console.error(
    '❌ Erro de conexão socket - mensagem:',
    error?.message,
    'timestamp:',
    new Date().toISOString()
  )

  if (
    error?.message?.includes('auth') ||
    error?.message?.includes('token') ||
    error?.message?.includes('unauthorized') ||
    error?.message?.includes('401')
  ) {
    console.error('🔴 Erro de autenticação detectado - token inválido ou expirado')
    localStorage.removeItem('token')
    sessionStorage.removeItem('token')
  }
})

// ============================================
// LISTENERS DE WHATSAPP SESSION
// ============================================

socket.on('whatsappSession', (data) => {
  console.log('📱 Recebido evento whatsappSession:', data)

  if (!data || !data.session) {
    console.warn('⚠️ Evento whatsappSession sem dados válidos:', data)
    return
  }

  const session = data.session

  if (window.$store) {
    window.$store.commit('UPDATE_WHATSAPPS', session)
    console.log(
      '✅ Store atualizado com sessão - id:',
      session.id,
      'name:',
      session.name,
      'status:',
      session.status,
      'hasQrcode:',
      !!session.qrcode
    )
  }
})

socket.on('whatsappMessage', (data) => {
  console.log('💬 Recebido evento whatsappMessage:', data)
})

export default socket
