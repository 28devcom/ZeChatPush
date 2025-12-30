import { Request, Response } from "express";
import { logger } from "../utils/logger";
import Whatsapp from "../models/Whatsapp";
import Queue from "../libs/Queue";
import { getIO } from "../libs/socket";
import {
  mapStatusToCanonical,
  ChannelStatus
} from "../utils/channelStatus";

/**
 * EvolutionWebhookController
 * Alinha eventos típicos da Evolution API:
 * - messages.upsert (mensagens novas)
 * - messages.update (acks/updates)
 * - qrcode.updated (novo QR)
 * - connection.update (mudança de estado)
 *
 * Ajuste os nomes exatos conforme a doc da instância ativa.
 */
class EvolutionWebhookController {
  static async handle(req: Request, res: Response): Promise<Response> {
    try {
      const event = (req.body?.event || req.body?.type || "").toString();
      const sessionId = String(
        req.body?.instance ||      // ← Evolution usa "instance"
        req.body?.instanceName ||  // ← Evolution Manager usa "instanceName"
        req.body?.session || 
        req.body?.sessionId || 
        ""
      );
      const data = req.body?.data || req.body;

      logger.info(`Evolution Webhook | event=${event} session=${sessionId}`);

      switch (event) {
        // Mensagens novas
        case "MESSAGES_UPSERT":
        case "messages.upsert":
        case "message.upsert": {
          await EvolutionWebhookController.handleIncomingMessage(sessionId, data);
          break;
        }
        // Atualizações/ACK de mensagem
        case "MESSAGES_UPDATE":
        case "messages.update":
        case "message.update": {
          await EvolutionWebhookController.handleMessageUpdate(sessionId, data);
          break;
        }
        // ✅ NOVO: Mensagens editadas
        case "MESSAGES_EDITED":
        case "messages.edited": {
          await EvolutionWebhookController.handleMessageUpdate(sessionId, data);
          break;
        }
        // ✅ NOVO: Envio de mensagem
        case "SEND_MESSAGE":
        case "send.message": {
          await EvolutionWebhookController.handleIncomingMessage(sessionId, data);
          break;
        }
        // QR Code atualizado
        case "QRCODE_UPDATED":
        case "qrcode.updated":
        case "qr.updated":
        case "qr": {
          await EvolutionWebhookController.handleQrCode(sessionId, data);
          break;
        }
        // Mudança de estado de conexão
        case "CONNECTION_UPDATE":
        case "connection.update":
        case "connection.state":
        case "connection": {
          await EvolutionWebhookController.handleConnectionUpdate(sessionId, data);
          break;
        }
        // ✅ NOVO: Atualizações de chats
        case "CHATS_UPSERT":
        case "chats.update": {
          await EvolutionWebhookController.handleChatsUpdate(sessionId);
          break;
        }
        // Upserts auxiliares (podem ser usados no futuro para sync)
        case "CONTACTS_UPSERT":
        case "CONTACTS_UPSERT": {
          logger.info(`Evolution Webhook | upsert event received: ${event}`);
          break;
        }
        default: {
          logger.warn(`Evolution Webhook | evento não mapeado: ${event}`);
          break;
        }
      }
    } catch (err) {
      logger.error(`Evolution Webhook error: ${err}`);
    }
    // Sempre 200 para evitar retries excessivos
    return res.status(200).json({ received: true });
  }

  private static async handleIncomingMessage(sessionId: string, payload: any): Promise<void> {
    if (!sessionId) return;

    const msg = Array.isArray(payload?.messages) ? payload.messages[0] : payload?.message || payload;

    const adaptedMessage = {
      message_id: msg?.key?.id || msg?.id || "",
      body: msg?.message?.conversation || msg?.message?.extendedTextMessage?.text || msg?.text || "",
      fromMe: !!msg?.key?.fromMe,
      sender: msg?.key?.participant || msg?.key?.remoteJid || msg?.from || msg?.sender || "",
      timestamp: Math.floor(Date.now() / 1000)
    };

    await Queue.add("ProcessIncomingWhatsAppMessage", {
      sessionId,
      adaptedMessage
    });

    const io = getIO();
    io.to(sessionId).emit("whatsappMessage", { action: "new", message: adaptedMessage });
  }

  private static async handleMessageUpdate(sessionId: string, payload: any): Promise<void> {
    const ack = payload?.status || payload?.ack;
    const messageId = payload?.key?.id || payload?.id;

    const io = getIO();
    io.to(sessionId).emit("whatsappMessage", { action: "ack", message: { id: messageId, ack } });
  }

  private static async findWhatsappBySession(sessionId: string): Promise<any | null> {
    // ✅ CORRIGIDO: Melhora correlação instância Evolution ↔ WhatsApp no banco

    // Tenta 1: Por name ( Evolution usa instanceName como name )
    const whereByName = { name: sessionId } as any;
    const byName = await (Whatsapp as any).findOne({ where: whereByName });
    if (byName) {
      logger.debug(`findWhatsappBySession | Encontrado por name="${sessionId}"`);
      return byName;
    }

    // Tenta 2: Por session
    const whereBySession = { session: sessionId } as any;
    const bySession = await (Whatsapp as any).findOne({ where: whereBySession });
    if (bySession) {
      logger.debug(`findWhatsappBySession | Encontrado por session="${sessionId}"`);
      return bySession;
    }

    // ✅ NOVO: Tenta 3: Por ID primário (se sessionId for numérico)
    // Evolution API usa instanceName = whatsapp.id quando cria instância
    if (/^\d+$/.test(sessionId)) {
      const whereById = { id: Number(sessionId) } as any;
      const byId = await (Whatsapp as any).findOne({ where: whereById });
      if (byId) {
        logger.debug(`findWhatsappBySession | Encontrado por id=${sessionId}`);
        return byId;
      }
    }

    logger.warn(`findWhatsappBySession | NÃO encontrado para sessionId="${sessionId}"`);
    return null;
  }

  private static async handleQrCode(sessionId: string, payload: any): Promise<void> {
    // ✅ CORRIGIDO: Extrai QR Code como string base64 do objeto Evolution
    let qrCodeString = payload?.qrcode || payload?.qrCode || payload?.base64 || payload?.image || payload?.code;

    // A Evolution API v2.2.3 envia qrcode como objeto:
    // { instance: '...', code: '...', base64: 'data:image/png;base64,...' }
    if (qrCodeString && typeof qrCodeString === 'object') {
      qrCodeString = qrCodeString.base64 || qrCodeString.code || null;
    }

    // Se ainda não for string, tenta converter
    if (qrCodeString && typeof qrCodeString !== 'string') {
      try {
        qrCodeString = JSON.stringify(qrCodeString);
      } catch {
        qrCodeString = null;
      }
    }

    if (!sessionId || !qrCodeString) return;

    const whatsapp = await EvolutionWebhookController.findWhatsappBySession(sessionId);
    if (whatsapp) {
      // ✅ CORRIGIDO: Salva QR como string, não objeto
      await whatsapp.update({
        qrcode: qrCodeString,
        status: ChannelStatus.QRCODE  // ← Garante que status está correto
      });

      const io = getIO();
      io.emit(`${whatsapp.tenantId}:whatsappSession`, {
        action: "qrcode",
        session: whatsapp.toJSON()
      });

      logger.info(`Evolution Webhook | QR Code atualizado para sessionId=${sessionId} (length=${qrCodeString.length})`);
    }
  }

  private static async handleConnectionUpdate(sessionId: string, payload: any): Promise<void> {
    const state = (payload?.state || payload?.status || payload)?.toString().toLowerCase();

    // Verifica se há QR Code no payload
    const hasQrCode = Boolean(
      payload?.qrcode ||
      payload?.qrCode ||
      payload?.qr ||
      payload?.base64 ||
      payload?.code
    );

    // ✅ CORRIGIDO: Usa mapeamento canônico de status
    // O frontend entende: DISCONNECTED, CONNECTING, QRCODE, CONNECTED
    const status = mapStatusToCanonical("evolution", state, hasQrCode);

    logger.info(
      `Evolution Webhook | Connection update: sessionId=${sessionId}, state=${state} -> status=${status}, hasQR=${hasQrCode}`
    );

    const whatsapp = await EvolutionWebhookController.findWhatsappBySession(sessionId);
    if (whatsapp) {
      await whatsapp.update({ status });
      const io = getIO();
      io.emit(`${whatsapp.tenantId}:whatsappSession`, {
        action: "update",
        session: whatsapp.toJSON()
      });
    }
  }

  /**
   * ✅ NOVO: Trata atualizações de chats
   */
  private static async handleChatsUpdate(sessionId: string): Promise<void> {
    logger.info(`Evolution Webhook | Chats update: sessionId=${sessionId}`);
    // Apenas log por enquanto não há necessidade de processar
  }
}

export default EvolutionWebhookController;
