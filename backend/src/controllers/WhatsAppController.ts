import { Request, Response } from "express";
import { getIO } from "../libs/socket";
import WhatsAppProvider from "../providers/WhatsAppProvider";
import AppError from "../errors/AppError";
import Tenant from "../models/Tenant";
import Whatsapp from "../models/Whatsapp";
import { logger } from "../utils/logger";
import { mapStatusToCanonical, ChannelStatus } from "../utils/channelStatus";

import DeleteWhatsAppService from "../services/WhatsappService/DeleteWhatsAppService";
import ListWhatsAppsService from "../services/WhatsappService/ListWhatsAppsService";
import ShowWhatsAppService from "../services/WhatsappService/ShowWhatsAppService";
import UpdateWhatsAppService from "../services/WhatsappService/UpdateWhatsAppService";
import CreateWhatsAppService from "../services/WhatsappService/CreateWhatsAppService";

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { tenantId } = req.user;

  const whatsapps = await ListWhatsAppsService(tenantId);

  return res.status(200).json(whatsapps);
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  const { whatsappId } = req.params;
  const { tenantId } = req.user;

  const whatsapp = await ShowWhatsAppService({ id: whatsappId, tenantId });

  return res.status(200).json(whatsapp);
};

const getTenantmaxConnections = async (tenantId: string): Promise<number> => {
  try {
    const tenant = await Tenant.findOne({ where: { id: tenantId } });
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }
    return tenant.maxConnections;
  } catch (error) {
    throw new AppError("Error fetching maxConnections", 500);
  }
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { whatsappId } = req.params;
  const whatsappData = req.body;
  const { tenantId } = req.user;
  const whatsapps = await ListWhatsAppsService(tenantId);
  if (whatsapps.length >= Number(process.env.CONNECTIONS_LIMIT)) {
    throw new AppError("ERR_NO_PERMISSION_CONNECTIONS_LIMIT", 400);
  }
  
  const maxConnections = await getTenantmaxConnections(String(tenantId));
  if (whatsapps.length >= maxConnections) {
    throw new AppError("ERR_NO_PERMISSION_CONNECTIONS_LIMIT", 400);
  }

  const { whatsapp } = await CreateWhatsAppService({
    ...whatsappData,
    whatsappId,
    tenantId
  });

  return res.status(200).json(whatsapp);
};

export const update = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const whatsappData = req.body;
  const { tenantId } = req.user;

  const { whatsapp } = await UpdateWhatsAppService({
    whatsappData,
    whatsappId,
    tenantId
  });

  return res.status(200).json(whatsapp);
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { tenantId } = req.user;
  
  await DeleteWhatsAppService(whatsappId, tenantId);
  
  // Usar WhatsAppProvider para deletar sessão no gateway
  try {
    await WhatsAppProvider.getInstance().deleteSession(String(whatsappId));
  } catch (error) {
    console.error(`Erro ao deletar sessão no gateway: ${error}`);
  }

  const io = getIO();
  io.emit(`${tenantId}:whatsapp`, {
    action: "delete",
    whatsappId: +whatsappId
  });

  return res.status(200).json({ message: "Whatsapp deleted." });
};

/**
 * Gera novo QR Code usando Evolution API v2.3
 * Endpoint: GET /whatsapp/:whatsappId/qrcode
 */
export const generateQrCode = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { whatsappId } = req.params;
    const { tenantId } = req.user;

    const whatsapp = await Whatsapp.findByPk(whatsappId);

    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    // Verifica se o whatsapp pertence ao tenant
    if (whatsapp.tenantId !== tenantId) {
      return res.status(403).json({ error: "Sem permissão para acessar este WhatsApp" });
    }

    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.id.toString();
    
    // Chama método público para obter QR Code
    const qrData = await provider.getQrCode(sessionId);
    
    if (!qrData) {
      throw new AppError("Evolution API não configurada", 500);
    }
    
    const qrCode = qrData.base64 || qrData.code;

    if (!qrCode) {
      throw new AppError("Não foi possível obter o QR Code da Evolution API", 500);
    }

    // Atualiza no banco
    await whatsapp.update({
      qrcode: qrCode,
      status: ChannelStatus.QRCODE
    });

    // Emite via socket
    const io = getIO();
    io.emit(`${whatsapp.tenantId}:whatsappSession`, {
      action: "qrcode",
      session: whatsapp.toJSON()
    });

    logger.info(`QR Code gerado para whatsappId=${whatsappId}`);

    return res.json({ qrcode: qrCode, status: ChannelStatus.QRCODE });
  } catch (error: any) {
    logger.error(`Erro ao gerar QR Code: ${error}`);
    return res.status(500).json({
      error: "Erro ao gerar QR Code",
      details: error.message
    });
  }
};

/**
 * Verifica status da conexão via Evolution API
 * Endpoint: GET /whatsapp/:whatsappId/connection-status
 */
export const checkConnectionStatus = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { whatsappId } = req.params;
    const { tenantId } = req.user;

    const whatsapp = await Whatsapp.findByPk(whatsappId);

    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    // Verifica se o whatsapp pertence ao tenant
    if (whatsapp.tenantId !== tenantId) {
      return res.status(403).json({ error: "Sem permissão para acessar este WhatsApp" });
    }

    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.id.toString();
    
    // Chama método público para obter estado da conexão
    const connectionData = await provider.getConnectionState(sessionId);
    
    if (!connectionData) {
      throw new AppError("Evolution API não configurada", 500);
    }
    
    const state = connectionData.state || connectionData.connectionStatus || "";
    const hasQrCode = Boolean(
      connectionData.qrcode ||
      connectionData.qrCode ||
      connectionData.qr ||
      connectionData.base64 ||
      connectionData.code
    );
    
    // Usa mapeamento canônico de status
    const status = mapStatusToCanonical("evolution", state, hasQrCode);

    // Atualiza no banco se status mudou
    if (status !== whatsapp.status) {
      await whatsapp.update({ status });
    }

    return res.json({
      status,
      state,
      instance: connectionData
    });
  } catch (error: any) {
    logger.error(`Erro ao verificar status: ${error}`);
    return res.status(500).json({
      error: "Erro ao verificar status",
      details: error.message
    });
  }
};

/**
 * Reinicia instância e gera novo QR Code
 * Endpoint: POST /whatsapp/:whatsappId/restart
 */
export const restartInstance = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { whatsappId } = req.params;
    const { tenantId } = req.user;

    const whatsapp = await Whatsapp.findByPk(whatsappId);

    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    // Verifica se o whatsapp pertence ao tenant
    if (whatsapp.tenantId !== tenantId) {
      return res.status(403).json({ error: "Sem permissão para acessar este WhatsApp" });
    }

    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.name; // ✅ CORRIGIDO: Usa nome em vez de ID para reiniciar instância correta
    
    // Chama método público para reiniciar instância
    const restartData = await provider.restartInstanceEvolution(sessionId);
    
    if (!restartData) {
      throw new AppError("Evolution API não configurada", 500);
    }
    
    const qrCode = restartData.base64 || restartData.code;

    // Atualiza no banco
    await whatsapp.update({
      qrcode: qrCode,
      status: ChannelStatus.QRCODE
    });

    // Emite via socket
    const io = getIO();
    io.emit(`${whatsapp.tenantId}:whatsappSession`, {
      action: "qrcode",
      session: whatsapp.toJSON()
    });

    logger.info(`Instância reiniciada para whatsappId=${whatsappId}`);

    return res.json({
      qrcode: qrCode,
      status: ChannelStatus.QRCODE
    });
  } catch (error: any) {
    logger.error(`Erro ao reiniciar instância: ${error}`);
    return res.status(500).json({
      error: "Erro ao reiniciar instância",
      details: error.message
    });
  }
};
