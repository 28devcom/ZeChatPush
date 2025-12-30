import express from "express";
import isAuth from "../middleware/isAuth";

import * as WhatsAppController from "../controllers/WhatsAppController";

const whatsappRoutes = express.Router();

whatsappRoutes.get("/whatsapp/", isAuth, WhatsAppController.index);

whatsappRoutes.get("/whatsapp/:whatsappId", isAuth, WhatsAppController.show);
whatsappRoutes.put("/whatsapp/:whatsappId", isAuth, WhatsAppController.update);

whatsappRoutes.post("/whatsapp", isAuth, WhatsAppController.store);

// Novas rotas para QR Code via Evolution API v2.3
whatsappRoutes.get("/whatsapp/:whatsappId/qrcode", isAuth, WhatsAppController.generateQrCode);
whatsappRoutes.get("/whatsapp/:whatsappId/connection-status", isAuth, WhatsAppController.checkConnectionStatus);
whatsappRoutes.post("/whatsapp/:whatsappId/restart", isAuth, WhatsAppController.restartInstance);

// Retirada opção para não gerar inconsistência nas rotinas.
// Futuramente avaliar a reimplantação da opção. Na rotina atual, ao remover,
// o campo isDeleted é marcado para true, e não é mais exibido na listagem de conexões.
// O problema é que existem diversas rotians que consultam o whatsapp para obter informações.
// Futuramente, deveremos identificar todas as funções para customizar o comportamento, evitando
// consultas no whatsapp caso a sessão/conexão esteja marcada como isDeleted
whatsappRoutes.delete(
  "/whatsapp/:whatsappId",
  isAuth,
  WhatsAppController.remove
);

export default whatsappRoutes;
