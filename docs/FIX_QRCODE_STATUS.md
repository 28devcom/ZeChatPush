# 🔧 Correção do Problema de QR Code com Evolution API

## Problema Identificado

### Sintoma
- Ao criar um canal WhatsApp (ex: "MKT03"), o sistema cria uma instância na Evolution API
- O QR Code aparece no banco de dados
- Mas o **modal do QR Code NÃO aparece no frontend**
- O botão "QR Code" não fica visível

### Causa Raiz

O **Gap Crítico #1** identificado na análise técnica:

**Backend (Evolution API)** envia status:
- `"qr_code"` (COM underscore)
- `"connected"` (minúsculo)
- `"connecting"` (minúsculo)

**Frontend espera:**
- `"QRCODE"` (SEM underscore, em MAIÚSCULO)
- `"CONNECTED"` (em MAIÚSCULO)
- `"CONNECTING"` (em MAIÚSCULO)

No arquivo `frontend/src/pages/sessaoWhatsapp/Index.vue` (linha 107):
```javascript
v-if="item.type == 'whatsapp' && item.status == 'qrcode'"
```

Como o status no banco era `"connecting"`, a condição nunca era satisfeita, então o botão não aparecia!

---

## ✅ Correções Implementadas

### 1. Módulo de Padronização de Status

**Arquivo criado:** `backend/src/utils/channelStatus.ts`

Define um **enum canônico** de status que toda a aplicação entende:

```typescript
export enum ChannelStatus {
  DISCONNECTED = "DISCONNECTED",
  CONNECTING = "CONNECTING",
  QRCODE = "QRCODE",        // ← SEM underscore!
  CONNECTED = "CONNECTED",
  ERROR = "ERROR"
}
```

Funções de mapeamento:
- `mapEvolutionStatusToCanonical()` - Converte status da Evolution API
- `mapGatewayStatusToCanonical()` - Converte status do gateway legado
- `mapStatusToCanonical()` - Auto-detecta e aplica mapeamento correto

### 2. Atualização do WhatsAppProvider

**Arquivo:** `backend/src/providers/WhatsAppProvider.ts`

Métodos corrigidos para usar o mapeamento canônico:

✅ `createSessionEvolution()`
- Converte status da Evolution (`"open"`, `"connected"`, `"qr"`) → `"CONNECTED"`, `"QRCODE"`, etc.

✅ `getSessionStatus()`
- Retorna status canônico

✅ `createSessionGateway()`
- Converte status do gateway legado

### 3. Atualização do EvolutionWebhookController

**Arquivo:** `backend/src/controllers/EvolutionWebhookController.ts`

Métodos corrigidos:

✅ `handleConnectionUpdate()`
- Usa mapeamento canônico para status
- Detecta se há QR Code e define status como `"QRCODE"`
- Emite evento Socket.io para frontend atualizar em tempo real

✅ `handleQrCode()`
- Quando QR é recebido via webhook, define status como `"QRCODE"` (antes não definia!)

✅ `findWhatsappBySession()` (Gap Crítico #2)
- Melhora correlação entre instância Evolution e registro no banco
- Agora busca por: `name`, `session`, E `id` (quando sessionId é numérico)

---

## 🔄 Como Testar

### Passo 1: Reiniciar o Backend

```bash
# Se usando Docker
docker compose restart backend

# Ver logs
docker compose logs -f backend
```

### Passo 2: Criar um Novo Canal

1. Acesse o frontend: http://localhost:3000
2. Vá em "Canais"
3. Clique em "Adicionar"
4. Crie um canal WhatsApp (ex: "TESTE01")
5. Após criar, clique em "Conectar"

### Passo 3: Verificar QR Code

**O que DEVERIA acontecer:**

1. Status mudar para "CONNECTING" ou "QRCODE"
2. Botão "QR Code" aparecer quando status for "QRCODE"
3. Ao clicar, modal com QR Code abrir

**Se ainda não aparecer, clique em "Novo QR Code":**

1. Clique no botão "Novo QR Code"
2. Aguarde 4-5 segundos
3. Modal deverá abrir com o QR Code

### Passo 4: Escanear o QR

1. Abra o WhatsApp no celular
2. Menu → Dispositivos conectados → Conectar
3. Escaneie o QR Code

### Passo 5: Verificar Conexão

Após escanear:
- Status deverá mudar para "CONNECTED"
- Botão "Desconectar" aparecerá
- Número do WhatsApp deverá aparecer

---

## 🔍 Verificar Logs

### Ver logs do Backend

```bash
docker compose logs backend | grep -E "status|QR|Evolution"
```

**Deveria ver algo como:**
```
✅ Evolution instance "5" status: close -> QRCODE, hasQR: true
Evolution Webhook | Connection update: sessionId=5, state=close -> status=QRCODE, hasQR=true
Evolution Webhook | QR Code atualizado para sessionId=5
```

### Ver banco de dados

```bash
docker compose exec postgres psql -U chatex -d chatex -c '
SELECT id, name, status, substring(qrcode, 1, 50) as qr_preview
FROM "Whatsapps"
WHERE type = '\''whatsapp'\''
ORDER BY id DESC LIMIT 5;
'
```

**Deveria ver status como "QRCODE" ou "CONNECTED":**
```
id  |  name   | status    | qr_preview
----+---------+-----------+-------------
 5  | MKT03   | QRCODE    | 2@mA7PO/Hvaatu...
 6  | TESTE01 | CONNECTING |
```

---

## 🐛 Se Ainda Não Funcionar

### 1. Verificar se QR Code está no banco

```bash
docker compose exec postgres psql -U chatex -d chatex -c '
SELECT id, name, length(qrcode) as qr_length, status
FROM "Whatsapps"
WHERE id = 5;
'
```

Se `qr_length` > 0 e `status` = "QRCODE", o problema está no frontend.

### 2. Verificar se backend retornou QR Code

```bash
curl http://localhost:3100/whatsapp/whatsapp/5
```

Resposta deveria ter `qrcode` e `status: "QRCODE"`.

### 3. Verificar console do navegador (F12)

- Erros de Socket.io?
- Erros de API?
- Status do item correto?

### 4. Forçar recriação do canal

1. Desconecte o canal
2. Delete o canal
3. Crie novamente
4. Conecte novamente

---

## 📋 Checklist de Verificação

- [ ] Backend reiniciado com as correções
- [ ] Logs mostram mapeamento de status correto
- [ ] Status no banco é "DISCONNECTED", "CONNECTING", "QRCODE" ou "CONNECTED"
- [ ] Botão "QR Code" aparece quando status é "QRCODE"
- [ ] Modal do QR Code abre corretamente
- [ ] QR Code é visível no modal
- [ ] Escaneando o QR, status muda para "CONNECTED"
- [ ] Número do WhatsApp aparece após conexão

---

## 📊 Tabela de Mapeamento (Referência)

| Evolution API | Status Canônico | Frontend Reage |
|--------------|-----------------|----------------|
| `open`, `connected` | `CONNECTED` | ✅ Botão "Desconectar" |
| `close`, `disconnected` | `DISCONNECTED` | ✅ Botão "Conectar" |
| `qr`, `qr_code` + hasQR | `QRCODE` | ✅ Botão "QR Code" |
| `connecting` (padrão) | `CONNECTING` | ✅ Spinner "Conectando" |

---

## 🚀 Próximas Melhorias (Sugeridas)

1. **Socket Event-Driven** (Gap Crítico #3)
   - Em vez de polling (esperar X segundos), usar Socket.io
   - Quando webhook recebe QRCODE_UPDATED, emitir evento
   - Frontend abre modal automaticamente

2. **Timeout e Retry**
   - Se QR não aparecer após 30s, oferecer opção de recriar
   - Tentar reconectar automaticamente 3 vezes

3. **Validação de Conexão**
   - Heartbeat para verificar se sessão está realmente ativa
   - Reconectar automaticamente se desconectar

---

## 📝 Arquivos Modificados

| Arquivo | Alterações |
|---------|------------|
| `backend/src/utils/channelStatus.ts` | ✅ NOVO - Módulo de padronização de status |
| `backend/src/interfaces/IChannelProvider.ts` | ✅ Session usa ChannelStatus como tipo |
| `backend/src/providers/WhatsAppProvider.ts` | ✅ Usa mapeamento canônico em todos os métodos |
| `backend/src/controllers/EvolutionWebhookController.ts` | ✅ Usa mapeamento canônico + melhora findWhatsappBySession |

---

## 🎯 Resumo

**Problema:** Status inconsistente entre backend e frontend → Botão QR não aparecia

**Solução:**
1. Criou enum canônico de status
2. Atualizou provider para traduzir status da Evolution
3. Atualizou webhook para traduzir status
4. Melhorou correlação instância ↔ banco

**Resultado Esperado:**
- ✅ Botão "QR Code" aparece automaticamente
- ✅ Modal abre com QR Code
- ✅ Status reflete estado real da conexão
- ✅ Atualização em tempo real via Socket.io

---

**Teste agora e me diga se funcionou!** 🚀
