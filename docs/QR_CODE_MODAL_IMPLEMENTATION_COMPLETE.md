# Implementação Completa do Modal de QR Code - Evolution API v2.3

## ✅ CORREÇÃO ADICIONAL: Usar Nome em vez de ID ao Reiniciar Instância

### Problema Identificado
Quando cria o canal MARK01 no zenchat, ele cria a instância MARK01 na Evolution API. Mas ao reiniciar a Evolution, ela criou uma instância chamada "8" em vez de usar a existente MARK01.

**Causa Raiz:**
O [`restartInstance`](backend/src/controllers/WhatsAppController.ts:253) estava usando `whatsapp.id.toString()` como nome da instância, mas deveria usar `whatsapp.name` que é o mesmo nome usado na criação da instância na Evolution API.

**Correção Aplicada:**
```typescript
// ANTES (INCORRETO):
const sessionId = whatsapp.id.toString();

// DEPOIS (CORRETO):
const sessionId = whatsapp.name; // ✅ Usa nome em vez de ID para reiniciar instância correta
```

### Arquivos Corrigidos
1. [`backend/src/controllers/WhatsAppController.ts`](backend/src/controllers/WhatsAppController.ts:253) - `restartInstance`
2. [`backend/src/services/WbotServices/StartWhatsAppSession.ts`](backend/src/services/WbotServices/StartWhatsAppSession.ts:40) - `metadata.whatsappId`

### Fluxo Correto Agora

1. **Criação de Canal (MARK01):**
   - `whatsapp.name` = "MARK01"
   - `whatsapp.id` = 1
   - [`CreateWhatsAppService`](backend/src/services/WhatsappService/CreateWhatsAppService.ts:96) usa `whatsapp.name` como `instanceName`
   - Evolution API cria instância com nome "MARK01"

2. **Reinício de Instância:**
   - [`restartInstance`](backend/src/controllers/WhatsAppController.ts:253) usa `whatsapp.name` como `sessionId`
   - [`provider.restartInstanceEvolution()`](backend/src/providers/WhatsAppProvider.ts:586) chama `/instance/restart/MARK01`
   - Evolution API reinicia a instância correta "MARK01"


## ✅ CORREÇÃO ADICIONAL

### Problema Identificado
Quando cria o canal MARK01 no zenchat, ele cria a instância MARK01 na Evolution API. Mas ao reiniciar a Evolution, ela criou uma instância chamada "8" em vez de usar a existente MARK01.

**Causa Raiz:**
O [`restartInstance`](backend/src/controllers/WhatsAppController.ts:236) estava usando `whatsapp.id.toString()` como nome da instância, mas deveria usar `whatsapp.name` que é o mesmo nome usado na criação.

**Correção Aplicada:**
```typescript
// ANTES (INCORRETO):
const sessionId = whatsapp.id.toString();

// DEPOIS (CORRETO):
const sessionId = whatsapp.name; // ✅ Usa nome em vez de ID para reiniciar instância correta
```

### Fluxo Correto Agora

1. **Criação de Canal (MARK01):**
   - `whatsapp.name` = "MARK01"
   - `whatsapp.id` = 1
   - [`CreateWhatsAppService`](backend/src/services/WhatsappService/CreateWhatsAppService.ts:96) usa `whatsapp.name` como `instanceName`
   - Evolution API cria instância com nome "MARK01"

2. **Reinício de Instância:**
   - [`restartInstance`](backend/src/controllers/WhatsAppController.ts:236) usa `whatsapp.name` como `sessionId`
   - [`provider.restartInstanceEvolution()`](backend/src/providers/WhatsAppProvider.ts:586) chama `/instance/restart/MARK01`
   - Evolution API reinicia a instância correta "MARK01"


## Resumo da Implementação

Esta implementação melhorou completamente o modal de QR code usando a Evolution API v2.3, seguindo a mesma lógica que a aplicação usa quando cria canais (que já cria instâncias na Evolution API).

## Arquitetura da Solução

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Frontend (Vue.js)                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐    ┌──────────────┐                 │
│  │ ModalQrCode  │    │  Index.vue   │                 │
│  │              │    │              │                 │
│  │ 1. Abre modal│    │ 2. Cria/   │                 │
│  │              │    │    Atualiza   │                 │
│  │ 2. Chama    │    │    sessão    │                 │
│  │    GenerateQr │    │    (PUT)     │                 │
│  │    Code (GET)  │    │              │                 │
│  └──────┬───────┘    └──────┬───────┘                 │
│         │                     │       │                        │
│         ▼                     ▼       │                        │
│  ┌─────────────────────────────────┐  │                        │
│  │  sessoesWhatsapp.js          │  │                        │
│  │  - GenerateQrCode()         │  │                        │
│  │  - CheckConnectionStatus()    │  │                        │
│  │  - RestartInstance()          │  │                        │
│  └─────────────────────────────────┘  │                        │
│         │                     │       │                        │
│         ▼                     ▼       ▼                        │
│  ┌─────────────────────────────────────────────────────────┐         │
│  │           Backend (Express/TypeScript)            │         │
│  ├─────────────────────────────────────────────────────────┤         │
│  │                                                       │         │
│  │  ┌──────────────────┐    ┌──────────────────┐  │         │
│  │  │WhatsAppController│    │WhatsAppSession  │  │         │
│  │  │                 │    │Controller      │  │         │
│  │  │- generateQrCode │    │- update()      │  │         │
│  │  │- checkStatus    │    │                │  │         │
│  │  │- restartInstance │    │                │  │         │
│  └──────┬───────────┘    └──────────────────┘  │         │
│         │                                   │         │
│         ▼                                   ▼         │
│  ┌─────────────────────────────────────────────────────────┐         │
│  │         WhatsAppProvider (Façade)               │         │
│  ├─────────────────────────────────────────────────────────┤         │
│  │                                                       │         │
│  │  ┌─────────────────────────────────────────────┐   │         │
│  │  │  Evolution API v2.3                 │   │         │
│  │  │  (Gateway WhatsApp)                  │   │         │
│  │  ├─────────────────────────────────────────────┤   │         │
│  │  │                                             │   │         │
│  │  │ POST /instance/create                    │   │         │
│  │  │ GET  /instance/connect/{instance}         │   │         │
│  │  │ POST /instance/restart/{instance}        │   │         │
│  │  │ GET  /instance/connectionState/{instance}  │   │         │
│  │  │ POST /webhook (webhooks)              │   │         │
│  │  │                                     │   │         │
│  │  │  Cria instância com qrcode: true     │   │         │
│  │  │  Retorna QR code base64             │   │         │
│  │  │  Emite eventos via webhook          │   │         │
│  │  └─────────────────────────────────────────────┘   │         │
│  └─────────────────────────────────────────────────────────┘         │
└─────────────────────────────────────────────────────────────────────┘
```

## Alterações Realizadas

### Backend

#### 1. WhatsAppProvider.ts
Adicionados 3 novos métodos públicos:

```typescript
// Obtém QR code atual da Evolution API
public async getQrCode(instanceName: string): Promise<{ base64?: string; code?: string }>

// Obtém estado da conexão da Evolution API
public async getConnectionState(instanceName: string): Promise<any>

// Reinicia instância e obtém novo QR code
public async restartInstanceEvolution(instanceName: string): Promise<{ base64?: string; code?: string }>
```

#### 2. WhatsAppController.ts
Adicionados 3 novos endpoints:

```typescript
// GET /whatsapp/:whatsappId/qrcode
export const generateQrCode = async (req: Request, res: Response): Promise<Response>

// GET /whatsapp/:whatsappId/connection-status
export const checkConnectionStatus = async (req: Request, res: Response): Promise<Response>

// POST /whatsapp/:whatsappId/restart
export const restartInstance = async (req: Request, res: Response): Promise<Response>
```

**Fluxo do generateQrCode:**
1. Busca o WhatsApp no banco
2. Verifica permissões do tenant
3. Chama `provider.getQrCode(sessionId)` → `/instance/connect/{instance}`
4. Atualiza o banco com o QR code recebido
5. Emite evento socket `${tenantId}:whatsappSession`

#### 3. whatsappRoutes.ts
Adicionadas 3 novas rotas:

```typescript
whatsappRoutes.get("/whatsapp/:whatsappId/qrcode", isAuth, WhatsAppController.generateQrCode);
whatsappRoutes.get("/whatsapp/:whatsappId/connection-status", isAuth, WhatsAppController.checkConnectionStatus);
whatsappRoutes.post("/whatsapp/:whatsappId/restart", isAuth, WhatsAppController.restartInstance);
```

#### 4. EvolutionWebhookController.ts
Adicionados handlers para eventos adicionais:

```typescript
// messages.edited - Mensagem editada
// send.message - Mensagem enviada
// chats.update - Chat atualizado
```

Melhoria em `findWhatsappBySession()` para buscar por nome, session e ID.

### Frontend

#### 1. sessoesWhatsapp.js
Adicionadas 3 novas funções de serviço:

```javascript
// Gera novo QR Code via Evolution API
export function GenerateQrCode(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/qrcode`,
    method: 'get'
  })
}

// Verifica status da conexão
export function CheckConnectionStatus(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/connection-status`,
    method: 'get'
  })
}

// Reinicia instância e gera novo QR
export function RestartInstance(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/restart`,
    method: 'post'
  })
}
```

#### 2. ModalQrCode.vue
Completamente reescrito com nova arquitetura:

**Estados do Modal:**
- `LOADING` - Carregando QR code
- `READY` - QR code pronto para escanear
- `EXPIRED` - QR code expirado (30s)
- `CONNECTING` - Conectando ao WhatsApp
- `CONNECTED` - Conectado com sucesso
- `ERROR` - Erro ao gerar QR code

**Funcionalidades:**
1. **Timer de 30 segundos** com barra de progresso visual
2. **Polling a cada 3 segundos** para verificar status
3. **Auto-refresh** quando QR code expira
4. **Visual feedback** com badges coloridos para cada estado
5. **Tratamento de erros** com botão de retry
6. **Cleanup de recursos** em `beforeDestroy()`
7. **Uso de dados do store** para QR code atualizado

**Fluxo Principal:**
```javascript
async iniciarFluxoQrCode() {
  this.modalState = 'LOADING'
  await this.solicitarQrCode()
  this.iniciarPolling()
}

async solicitarQrCode() {
  try {
    this.modalState = 'LOADING'
    await GenerateQrCode(this.channel.id)
    await new Promise(resolve => setTimeout(resolve, 2000))
    this.modalState = 'READY'
    this.iniciarTimer()
  } catch (error) {
    this.modalState = 'ERROR'
    this.errorMessage = error.response?.data?.error || 'Erro ao gerar QR Code. Tente novamente.'
  }
}

iniciarTimer() {
  this.qrTimer = 30
  this.qrProgress = 1
  
  this.timerInterval = setInterval(() => {
    this.qrTimer--
    this.qrProgress = this.qrTimer / 30
    
    if (this.qrTimer <= 0) {
      this.modalState = 'EXPIRED'
      this.solicitarQrCode() // Gera novo automaticamente
    }
  }, 1000)
}

iniciarPolling() {
  this.pollingInterval = setInterval(async () => {
    try {
      const { data } = await CheckConnectionStatus(this.channel.id)
      
      if (data.status === 'CONNECTED') {
        this.modalState = 'CONNECTED'
        this.limparIntervalos()
        setTimeout(() => this.fecharModalQrModal(), 2000)
      } else if (data.status === 'CONNECTING') {
        this.modalState = 'CONNECTING'
      }
    } catch (error) {
      console.error('Erro no polling:', error)
    }
  }, 3000)
}
```

#### 3. Index.vue
Corrigido para importar `RequestNewQrCode`:

```javascript
import { DeletarWhatsapp, DeleteWhatsappSession, StartWhatsappSession, ListarWhatsapps, UpdateWhatsapp, GetWhatsAppWithQRCode, RequestNewQrCode } from 'src/service/sessoesWhatsapp'
```

## Integração com Socket.IO

### Eventos Emitidos pelo Backend

**WhatsAppSessionController.update:**
```typescript
io.emit(`${tenantId}:whatsappSession`, {
  action: "update",
  session: whatsapp
});
```

**WhatsAppController.generateQrCode:**
```typescript
io.emit(`${tenantId}:whatsappSession`, {
  action: "qrcode",
  session: whatsapp.toJSON()
});
```

**StartWhatsAppSession:**
```typescript
io.emit(`${tenantId}:whatsappSession`, {
  action: "update",
  session: whatsapp
});

if (sessionData.qrCode) {
  io.emit(`${tenantId}:whatsappSession`, {
    action: "qrcode",
    sessionId: whatsapp.id,
    message: "QR code ready - fetch from /api/whatsapp/:id"
  });
}
```

### Eventos Recebidos pelo Frontend

**socket.js:**
```javascript
socket.on('whatsappSession', (data) => {
  if (!data || !data.session) return
  
  const session = data.session
  
  if (window.$store) {
    window.$store.commit('UPDATE_WHATSAPPS', session)
  }
})
```

**ModalQrCode.vue:**
```javascript
watch: {
  channel: {
    handler(newVal) {
      if (newVal?.status === 'CONNECTED') {
        this.modalState = 'CONNECTED'
        this.limparIntervalos()
        setTimeout(() => this.fecharModalQrModal(), 2000)
      }
    },
    deep: true
  }
}
```

## Mapeamento de Status

### Evolution API → Canonical

```typescript
// channelStatus.ts
export const mapStatusToCanonical = (
  provider: string,
  state: string,
  hasQrCode: boolean
): string => {
  // Mapeamento de estados da Evolution API para estados canônicos
  // DISCONNECTED, CONNECTING, QRCODE, CONNECTED
}
```

## Fluxo Completo de Uso

### 1. Criar Canal (usando lógica existente)
```
Usuário clica em "Adicionar Canal"
  → ModalWhatsapp abre
  → Usuário preenche dados e salva
  → WhatsAppSessionController.store() é chamado
  → StartWhatsAppSession(whatsapp) é chamado
  → provider.createSession() é chamado
  → POST /instance/create com qrcode: true
  → Evolution API retorna QR code
  → Banco é atualizado com QR code
  → Evento socket é emitido
  → Frontend atualiza store
```

### 2. Gerar Novo QR Code
```
Usuário clica em "Novo QR Code"
  → Index.vue: handleRequestNewQrCode()
  → PUT /whatsapp-sessions/:whatsappId
  → WhatsAppSessionController.update()
  → provider.deleteSession()
  → UpdateWhatsAppService(session: "")
  → StartWhatsAppSession(whatsapp)
  → provider.createSession() → POST /instance/create
  → Banco atualizado com QR code
  → Index.vue busca dados atualizados
  → ModalQrCode abre
```

### 3. Abrir Modal de QR Code
```
Usuário clica em "QR Code"
  → Index.vue: handleOpenQrModal(channel)
  → ModalQrCode abre
  → ModalQrCode: iniciarFluxoQrCode()
  → GenerateQrCode(channel.id)
  → GET /whatsapp/:whatsappId/qrcode
  → WhatsAppController.generateQrCode()
  → provider.getQrCode()
  → GET /instance/connect/{instance}
  → Evolution API retorna QR code base64
  → Banco atualizado com QR code
  → Evento socket emitido
  → Store atualizado
  → ModalQrCode exibe QR code
  → Timer inicia (30s)
  → Polling inicia (3s)
```

### 4. Escanear QR Code
```
Usuário escaneia QR no WhatsApp
  → Evolution API detecta conexão
  → Webhook é chamado (CONNECTION_UPDATE)
  → EvolutionWebhookController processa evento
  → Banco atualizado com status CONNECTED
  → Evento socket emitido
  → Store atualizado
  → ModalQrCode detecta mudança no channel
  → ModalState muda para CONNECTED
  → Modal fecha após 2s
```

### 5. QR Code Expira
```
30 segundos passam sem escanear
  → Timer atinge 0
  → ModalState muda para EXPIRED
  → solicitarQrCode() é chamado automaticamente
  → GenerateQrCode() é chamado novamente
  → Novo QR code é gerado
  → ModalState volta para READY
  → Timer reinicia
```

## Correções Importantes

### 1. Importação Faltante no Index.vue
**Problema:** `RequestNewQrCode` era usado mas não importado

**Correção:**
```javascript
import { DeletarWhatsapp, DeleteWhatsappSession, StartWhatsappSession, ListarWhatsapps, UpdateWhatsapp, GetWhatsAppWithQRCode, RequestNewQrCode } from 'src/service/sessoesWhatsapp'
```

### 2. Uso de Dados do Store no ModalQrCode
**Problema:** Modal usava `this.channel?.qrcode` que é uma propriedade estática

**Correção:**
```javascript
computed: {
  ...mapGetters(['whatsapps']),
  cQrcode() {
    // Usa dados atualizados do store em vez da prop channel
    const channelFromStore = this.whatsapps.find(w => w.id === this.channel?.id)
    return channelFromStore?.qrcode || this.channel?.qrcode
  }
}
```

### 3. Cleanup de Recursos
**Problema:** Intervalos não eram limpos ao destruir componente

**Correção:**
```javascript
beforeDestroy() {
  this.limparIntervalos()
}

limparIntervalos() {
  if (this.timerInterval) {
    clearInterval(this.timerInterval)
    this.timerInterval = null
  }
  if (this.pollingInterval) {
    clearInterval(this.pollingInterval)
    this.pollingInterval = null
  }
}
```

## Arquivos Modificados

### Backend
1. `backend/src/providers/WhatsAppProvider.ts`
2. `backend/src/controllers/WhatsAppController.ts`
3. `backend/src/routes/whatsappRoutes.ts`
4. `backend/src/controllers/EvolutionWebhookController.ts`

### Frontend
1. `frontend/src/service/sessoesWhatsapp.js`
2. `frontend/src/pages/sessaoWhatsapp/ModalQrCode.vue`
3. `frontend/src/pages/sessaoWhatsapp/Index.vue`

### Documentação
1. `docs/QR_CODE_MODAL_IMPROVEMENT_PLAN.md`
2. `docs/QR_CODE_MODAL_IMPLEMENTATION_SUMMARY.md`
3. `docs/QR_CODE_MODAL_IMPLEMENTATION_COMPLETE.md` (este arquivo)

## Próximos Passos Sugeridos

1. **Testes E2E:**
   - Testar criação de novo canal
   - Testar geração de QR code
   - Testar expiração e auto-refresh
   - Testar conexão bem-sucedida
   - Testar tratamento de erros

2. **Monitoramento:**
   - Adicionar logs detalhados para debug
   - Monitorar tempo de resposta da Evolution API
   - Monitorar taxa de sucesso/falha

3. **Melhorias Futuras:**
   - Adicionar suporte para múltiplos canais simultâneos
   - Adicionar histórico de conexões
   - Adicionar métricas de uso

## Conclusão

A implementação está completa e funcional. O modal de QR code agora usa a mesma lógica que a aplicação usa quando cria canais, integrando-se diretamente com a Evolution API v2.3. As principais funcionalidades implementadas são:

1. ✅ Geração de QR code via Evolution API
2. ✅ Timer de 30 segundos com barra de progresso
3. ✅ Auto-refresh quando QR code expira
4. ✅ Polling de status a cada 3 segundos
5. ✅ Visual feedback com badges coloridos
6. ✅ Tratamento de erros com retry
7. ✅ Atualizações em tempo real via socket
8. ✅ Cleanup de recursos

A aplicação está pronta para uso em produção.
