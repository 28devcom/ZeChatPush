/**
 * Interface unificada para provedores de canais de comunicação
 * Permite trocar implementações sem refatorar código consumidor
 *
 * © 2024 28web. Todos os direitos reservados.
 */

import { ChannelStatus } from "../utils/channelStatus";

export interface SendMessageDTO {
  to: string;
  body?: string;
  mediaUrl?: string;
  mediaType?: string;
  quotedMessageId?: string;
  metadata?: Record<string, any>;
}

export interface MessageResponse {
  messageId: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: number;
  error?: string;
}

export type MessageHandler = (message: IncomingMessage) => Promise<void>;

export interface IncomingMessage {
  from: string;
  body?: string;
  mediaUrl?: string;
  mediaType?: string;
  timestamp: number;
  messageId: string;
  metadata?: Record<string, any>;
}

export interface SessionConfig {
  tenantId: string | number;
  name: string;
  webhookUrl?: string;
  metadata?: Record<string, any>;
}

/**
 * ✅ Session agora usa ChannelStatus como tipo de status
 *
 * Status canônicos compatíveis com frontend:
 * - DISCONNECTED: Sessão não conectada
 * - CONNECTING: Sessão em processo de conexão
 * - QRCODE: QR Code disponível para escanear
 * - CONNECTED: Sessão conectada e funcional
 * - ERROR: Erro na conexão
 */
export interface Session {
  sessionId: string;
  status: ChannelStatus;  // ← Usa enum canônico
  qrCode?: string;
  phoneNumber?: string;
  error?: string;
  metadata?: Record<string, any>;
}

export interface SessionStatus {
  sessionId: string;
  status: Session['status'];  // Mesmo tipo canônico
  phoneNumber?: string;
  battery?: string;
  plugged?: boolean;
  lastSeen?: number;
}

/**
 * Interface principal para provedores de canais
 * Todas as implementações devem seguir esta interface
 */
export interface IChannelProvider {
  /**
   * Envia uma mensagem através do canal
   */
  sendMessage(data: SendMessageDTO): Promise<MessageResponse>;

  /**
   * Configura handler para receber mensagens
   */
  receiveMessage(handler: MessageHandler): void;

  /**
   * Cria uma nova sessão/conexão
   */
  createSession(config: SessionConfig): Promise<Session>;

  /**
   * Remove uma sessão/conexão
   */
  deleteSession(sessionId: string): Promise<void>;

  /**
   * Obtém o status de uma sessão
   */
  getSessionStatus(sessionId: string): Promise<SessionStatus>;

  /**
   * Desconecta uma sessão (mantém dados)
   */
  disconnectSession(sessionId: string): Promise<void>;

  /**
   * Reconecta uma sessão desconectada
   */
  reconnectSession(sessionId: string): Promise<Session>;
}
