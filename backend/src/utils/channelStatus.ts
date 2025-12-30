/**
 * Módulo de Padronização de Status de Canal (WhatsApp)
 *
 * Define um enum canônico de status para toda a aplicação.
 *
 * Status canônico (constantes usadas no frontend/backend):
 * - DISCONNECTED: Sessão não conectada
 * - CONNECTING: Sessão em processo de conexão
 * - QRCODE: QR Code disponível para escanear
 * - CONNECTED: Sessão conectada e funcional
 * - ERROR: Erro na conexão
 *
 * Mapeamentos:
 * - Evolution API: open/connected → CONNECTED, qr/qr_code → QRCODE
 * - Gateway Legado: connected → CONNECTED, qrcode → QRCODE
 */

/**
 * Enum de status canônico do ZeChat (formato que o FRONTEND entende)
 */
export enum ChannelStatus {
  DISCONNECTED = "DISCONNECTED",
  CONNECTING = "CONNECTING",
  QRCODE = "QRCODE",        // ← SEM underscore!
  CONNECTED = "CONNECTED",
  ERROR = "ERROR"
}

/**
 * Mapeia status de Evolution API para status canônico
 *
 * Evolution API retorna:
 * - "open" ou "connected" → CONNECTED
 * - "close", "disconnect", "disconnected" → DISCONNECTED
 * - "qr", "qr_code", has QR → QRCODE
 * - "connecting" → CONNECTING
 */
export function mapEvolutionStatusToCanonical(
  evolutionState: string,
  hasQrCode: boolean = false
): ChannelStatus {
  const state = String(evolutionState || "").toLowerCase().trim();

  // Se há QR Code disponível
  if (hasQrCode || state === "qr" || state === "qr_code") {
    return ChannelStatus.QRCODE;
  }

  // Conectado
  if (state === "open" || state === "connected") {
    return ChannelStatus.CONNECTED;
  }

  // Desconectado
  if (
    state === "close" ||
    state === "disconnect" ||
    state === "disconnected"
  ) {
    return ChannelStatus.DISCONNECTED;
  }

  // Conectando (padrão)
  return ChannelStatus.CONNECTING;
}

/**
 * Mapeia status de Gateway Legado para status canônico
 */
export function mapGatewayStatusToCanonical(
  gatewayStatus: string
): ChannelStatus {
  const status = String(gatewayStatus || "").toLowerCase().trim();

  if (status === "qrcode") {
    return ChannelStatus.QRCODE;
  }

  if (status === "connected") {
    return ChannelStatus.CONNECTED;
  }

  if (status === "disconnected") {
    return ChannelStatus.DISCONNECTED;
  }

  // "opening", "connecting", etc.
  return ChannelStatus.CONNECTING;
}

/**
 * Mapeia qualquer status para status canônico (auto-detect)
 *
 * Detecta automaticamente se é Evolution ou Gateway e aplica
 * o mapeamento correto.
 */
export function mapStatusToCanonical(
  providerType: "evolution" | "gateway",
  status: string,
  hasQrCode?: boolean
): ChannelStatus {
  if (providerType === "evolution") {
    return mapEvolutionStatusToCanonical(status, hasQrCode);
  }

  return mapGatewayStatusToCanonical(status);
}

/**
 * Valida se um status é válido (pertence ao enum)
 */
export function isValidStatus(status: string): boolean {
  return Object.values(ChannelStatus).includes(status as ChannelStatus);
}

/**
 * Garante que o status está no formato canônico
 * (lança erro se não for válido)
 */
export function ensureCanonicalStatus(status: string): ChannelStatus {
  if (!isValidStatus(status)) {
    throw new Error(
      `Status inválido: "${status}". Status válidos: ${Object.values(
        ChannelStatus
      ).join(", ")}`
    );
  }
  return status as ChannelStatus;
}
