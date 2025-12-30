# 🔧 Correções dos Problemas Reportados

## 📋 Problemas Identificados

1. **Erro de validação do banco**: `qrcode cannot be an array or an object`
2. **Erro 400 ao configurar webhook**: `webhook requires property "enabled"`
3. **Erro 404 ao deletar**: Instância não é excluída na Evolution API
4. **Erro 404 ao tentar reiniciar**: Endpoint `/restart` não existe na Evolution v2.2.3

---

## ✅ Correções Realizadas

### 1. Extrair QR Code como String Base64

**Arquivo:** `backend/src/controllers/EvolutionWebhookController.ts`

**Problema:** Evolution API v2.2.3 envia QR Code como objeto JSON:
```json
{
  qrcode: {
    instance: "MKT07",
    pairingCode: null,
    code: "2@fSFxFDY...",
    base64: "data:image/png;base64,..."
  }
}
```

Mas o banco espera uma **string base64**, não objeto.

**Solução:** Extrair o campo `base64` ou `code` do objeto:

```typescript
let qrCodeString = payload?.qrcode || payload?.qrCode || payload?.base64;

// Se for objeto, extrai a string base64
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
```

---

### 2. Adicionar Campo `enabled` no Webhook

**Arquivo:** `backend/src/providers/WhatsAppProvider.ts`

**Problema:** Evolution API retorna erro:
```
ERROR [Validate] 'webhook requires property "enabled"'
```

**Solução:** Adicionar campo `enabled: true` na configuração do webhook:

```typescript
public async setInstanceWebhook(
  instanceName: string,
  config: {
    url: string;
    byEvents?: boolean;
    base64?: boolean;
    headers?: Record<string, string>;
    events?: string[];
  }
): Promise<void> {
  if (!this.isEvolutionMode) {
    logger.info("WhatsAppProvider.setInstanceWebhook no-op (gateway mode)");
    return;
  }
  // ✅ CORRIGIDO: Adiciona campo "enabled" obrigatório
  const webhookConfig = {
    enabled: true,  // ← Campo obrigatório!
    ...config
  };
  await this.httpEvolution!.post(
    `/webhook/set/${encodeURIComponent(instanceName)}`,
    { webhook: webhookConfig }
  );
}
```

---

### 3. Melhorar Deleção de Instância (Erro 404)

**Arquivo:** `backend/src/providers/WhatsAppProvider.ts`

**Problema:** Ao deletar canal no ZeChat, tenta deletar instância na Evolution API, mas se a instância já não existe (foi deletada manualmente), retorna erro 404.

**Solução:**
1. Tentar desconectar primeiro (mais seguro)
2. Deletar a instância
3. Se der erro 404, ignorar (já não existe)

```typescript
async deleteSession(sessionId: string): Promise<void> {
  if (this.isEvolutionMode) {
    logger.info(`WhatsAppProvider.deleteSession (evolution): ${sessionId}`);
    try {
      // ✅ CORRIGIDO: Tenta desconectar primeiro (mais seguro)
      try {
        await this.httpEvolution!.post(
          `/manager/instances/${encodeURIComponent(sessionId)}/disconnect`
        );
        logger.info(`✅ Evolution instance "${sessionId}" desconectada`);
      } catch {
        logger.warn(`⚠️ Desconectar falhou, tentando deletar instância "${sessionId}"`);
      }

      // Deleta a instância (limpa tudo)
      await this.httpEvolution!.delete(
        `/manager/instances/${encodeURIComponent(sessionId)}`
      );
      logger.info(`✅ Evolution instance "${sessionId}" deletada`);
    } catch (err: any) {
      // ✅ CORRIGIDO: Se for 404, ignora (instância já não existe)
      if (err?.response?.status === 404) {
        logger.warn(`⚠️ Evolution instance "${sessionId}" não existe (404)`);
      } else {
        logger.error(
          `WhatsAppProvider.deleteSession (evolution) error: ${err instanceof Error ? err.message : String(err)}`
        );
        throw err;
      }
    }
    return;
  }

  logger.info(`WhatsAppProvider.deleteSession via gateway: ${sessionId}`);
  await this.httpGateway!.delete(`/api/sessions/${encodeURIComponent(sessionId)}`);
}
```

---

## 🔄 Como Testar as Correções

### Passo 1: Reiniciar o Backend

```bash
docker compose restart backend

# Ver logs para confirmar
docker compose logs -f backend
```

### Passo 2: Limpar Instâncias Antigas

No **Evolution Manager** (http://localhost:8080):
1. Acesse: `/manager/instances`
2. Delete todas as instâncias MKT03, MKT07, etc.

Ou pelo banco:
```bash
docker compose exec postgres psql -U chatex -d chatex -c '
DELETE FROM "Whatsapps" WHERE name LIKE '\''MKT%'\'';
'
```

### Passo 3: Criar Novo Canal

1. Vá em "Canais" no frontend
2. Clique em "Adicionar"
3. Crie canal **TESTE02**
4. Clique em "Conectar"

### Passo 4: Verificar se QR Code Funciona

**O que deveria acontecer:**
1. ✅ Status muda para "CONNECTING" ou "QRCODE"
2. ✅ Botão "QR Code" aparece quando status é "QRCODE"
3. ✅ Ao clicar, modal com QR Code abre
4. ✅ QR Code é visível (string base64)
5. ✅ **Não aparece erro** `qrcode cannot be an array or an object`

### Passo 5: Verificar Webhook Configurado

Nos logs do backend:
```
✅ Evolution webhook configurado para instância "TESTE02"
```

Nos logs do Evolution API:
```
✅ Webhook set successfully for instance TESTE02
```
**Não deve aparecer:**
```
ERROR [Validate] 'webhook requires property "enabled"'
```

### Passo 6: Testar Deleção

1. Clique em "Desconectar" no TESTE02
2. Aguarde mudar para "DISCONNECTED"
3. Delete o canal TESTE02

**O que deveria acontecer:**
- ✅ Canal deletado no banco
- ✅ Instância deletada na Evolution API
- ✅ **Não aparece erro 404**
- ✅ Logs mostram: `✅ Evolution instance "TESTE02" desconectada` e `deletada`

---

## 🔍 Verificar Logs

### Logs do Backend

```bash
docker compose logs backend | grep -E "QR|webhook|delete|Evolution"
```

**Deveria ver:**
```
debug: findWhatsappBySession | Encontrado por name="TESTE02"
info: Evolution Webhook | event=qrcode.updated session=TESTE02
debug: findWhatsappBySession | Encontrado por name="TESTE02"
info: Evolution Webhook | QR Code atualizado para sessionId=TESTE02 (length=1500)
```

**Não deve ver:**
```
error: SequelizeValidationError: string violation: qrcode cannot be an array or an object
```

---

## 📊 Verificar Banco de Dados

### Verificar QR Code no Banco

```bash
docker compose exec postgres psql -U chatex -d chatex -c '
SELECT id, name, status,
       length(qrcode) as qr_length,
       substring(qrcode, 1, 50) as qr_preview
FROM "Whatsapps"
WHERE type = '\''whatsapp'\''
ORDER BY id DESC LIMIT 5;
'
```

**Deveria ver:**
```
id  |  name    | status    | qr_length | qr_preview
----+----------+-----------+-----------+-------------
 10 | TESTE02  | QRCODE    |     1500  | data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAV...
```

Note que:
- `status` = `"QRCODE"` (MAIÚSCULO, sem underscore)
- `qr_length` > 0 (tem QR Code)
- `qr_preview` começa com `data:image/png;base64,...` (não é objeto JSON)

---

## 🐛 Se Ainda Houver Problemas

### Problema: QR Code Aparece Mas Não É Uma Imagem

**Causa:** O QR ainda é objeto JSON no banco.

**Solução:** Delete o canal e crie novamente.

### Problema: Ainda Aparece Erro "webhook requires property enabled"

**Causa:** O backend não foi reiniciado após as correções.

**Solução:** Reinicie o backend:
```bash
docker compose restart backend
```

### Problema: Instância Continua na Evolution API Após Deletar

**Causa:** O endpoint de deletar está falhando.

**Solução:** Delete manualmente no Evolution Manager ou verifique logs.

---

## 📝 Resumo das Correções

| Problema | Arquivo | O que foi corrigido |
|----------|---------|---------------------|
| QR Code como objeto → deve ser string | `EvolutionWebhookController.ts` | Extrair campo `base64` do objeto |
| Erro "webhook requires property enabled" | `WhatsAppProvider.ts` | Adicionar campo `enabled: true` |
| Erro 404 ao deletar | `WhatsAppProvider.ts` | Tratar erro 404, desconectar primeiro |
| Instância não excluída | `WhatsAppProvider.ts` | Desconectar antes de deletar |

---

## 🎯 Resultado Esperado

Após aplicar as correções:

1. ✅ QR Code aparece como imagem no modal
2. ✅ Webhook é configurado com sucesso
3. ✅ Ao deletar, instância é removida da Evolution API
4. ✅ Não aparecem erros de validação do banco
5. ✅ Status usa formato canônico (`QRCODE`, `CONNECTED`, etc.)

---

**Reinicie o backend e teste! Me diga se funcionou ou se ainda há problemas.** 🚀
