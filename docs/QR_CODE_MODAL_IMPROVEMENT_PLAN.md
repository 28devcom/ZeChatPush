# Plano de Melhoria do Modal de QR Code - Evolution API v2.3

## 📋 Visão Geral

Este documento descreve o plano completo para melhorar o modal de QR code do sistema, utilizando a API Evolution v2.3 para geração e gerenciamento de QR codes de forma confiável e com atualizações em tempo real.

## 🎯 Objetivos

1. **Geração confiável de QR Code**: Utilizar endpoint oficial da Evolution API `/instance/connect/{instance}`
2. **Atualização automática**: Implementar polling para detectar QR expirado e gerar novo automaticamente
3. **Status em tempo real**: Usar websockets existentes para atualizações de status
4. **Feedback visual melhorado**: Adicionar estados de loading, erro e sucesso claros
5. **Tratamento de erros**: Capturar e exibir erros de forma amigável ao usuário

## 📊 Análise da API Evolution v2.3

### Endpoints Relevantes

#### 1. Criar Instância com QR Code
```http
POST {{baseUrl}}/instance/create
Content-Type: application/json
apikey: {{globalApikey}}

{
  "instanceName": "{{instance}}",
  "qrcode": true,
  "integration": "WHATSAPP-BAILEYS"
}
```

**Resposta**:
```json
{
  "instance": {
    "instanceName": "my-instance",
    "status": "created"
  },
  "qrcode": {
    "code": "base64_qr_code_string",
    "base64": "data:image/png;base64,..."
  }
}
```

#### 2. Obter QR Code (Connect)
```http
GET {{baseUrl}}/instance/connect/{{instance}}
apikey: {{apikey}}
```

**Resposta**:
```json
{
  "base64": "data:image/png;base64,...",
  "code": "qr_code_string"
}
```

#### 3. Verificar Status da Conexão
```http
GET {{baseUrl}}/instance/connectionState/{{instance}}
apikey: {{apikey}}
```

**Resposta**:
```json
{
  "instance": "my-instance",
  "state": "close", // open, connecting, close
  "connectionStatus": "close"
}
```

#### 4. Reiniciar Instância
```http
POST {{baseUrl}}/instance/restart/{{instance}}
apikey: {{apikey}}
```

**Resposta**:
```json
{
  "base64": "data:image/png;base64,...",
  "code": "qr_code_string"
}
```

## 🏗️ Arquitetura da Solução

### Fluxo de Geração de QR Code

```
┌─────────────────┐
│   Frontend     │
│  (ModalQrCode) │
└────────┬────────┘
         │ 1. Solicita QR Code
         ▼
┌─────────────────┐
│   Backend      │
│  (Controller)  │
└────────┬────────┘
         │ 2. GET /instance/connect/{instance}
         ▼
┌─────────────────┐
│ Evolution API   │
└────────┬────────┘
         │ 3. Retorna QR (base64)
         ▼
┌─────────────────┐
│   Backend      │
│  (Salva no DB) │
└────────┬────────┘
         │ 4. Emit via Socket
         ▼
┌─────────────────┐
│   Frontend     │
│  (Atualiza UI)  │
└─────────────────┘
```

### Estados do Modal de QR Code

| Estado | Descrição | Ação |
|--------|-----------|-------|
| `LOADING` | Carregando QR code | Exibir spinner |
| `READY` | QR code pronto | Exibir QR code |
| `EXPIRED` | QR code expirou | Gerar novo automaticamente |
| `CONNECTING` | Conectando ao WhatsApp | Exibir status |
| `CONNECTED` | Conectado com sucesso | Fechar modal |
| `ERROR` | Erro ao gerar QR | Exibir mensagem de erro |

### Polling para Atualização Automática

```
┌─────────────────────────────────────────────────────────────┐
│                    POLLING (30s)                         │
├─────────────────────────────────────────────────────────────┤
│  1. Verificar se QR ainda é válido                        │
│  2. Se expirado (> 30s), solicitar novo QR               │
│  3. Se conectado, parar polling e fechar modal            │
│  4. Se erro, exibir mensagem e permitir retry manual      │
└─────────────────────────────────────────────────────────────┘
```

## 🔧 Implementação

### Backend

#### 1. Novo Endpoint: Gerar QR Code
**Arquivo**: `backend/src/controllers/WhatsAppController.ts`

```typescript
/**
 * Gera novo QR Code usando Evolution API v2.3
 * Endpoint: GET /whatsapp/:id/qrcode
 */
static async generateQrCode(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    const whatsapp = await Whatsapp.findByPk(id);
    
    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    // Usa WhatsAppProvider para gerar QR via Evolution API
    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.id.toString(); // ou whatsapp.name

    // Chama endpoint /instance/connect/{instance}
    const qrResponse = await provider.httpEvolution.get(
      `/instance/connect/${encodeURIComponent(sessionId)}`
    );

    const qrCode = qrResponse.data?.base64 || qrResponse.data?.code;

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

    return res.json({ qrcode: qrCode });
  } catch (error) {
    logger.error(`Erro ao gerar QR Code: ${error}`);
    return res.status(500).json({ 
      error: "Erro ao gerar QR Code",
      details: error.message 
    });
  }
}
```

#### 2. Novo Endpoint: Verificar Status da Conexão
**Arquivo**: `backend/src/controllers/WhatsAppController.ts`

```typescript
/**
 * Verifica status da conexão via Evolution API
 * Endpoint: GET /whatsapp/:id/connection-status
 */
static async checkConnectionStatus(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    const whatsapp = await Whatsapp.findByPk(id);
    
    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.id.toString();

    const statusResponse = await provider.httpEvolution.get(
      `/instance/connectionState/${encodeURIComponent(sessionId)}`
    );

    const state = statusResponse.data?.state || statusResponse.data?.connectionStatus;
    const status = mapStatusToCanonical("evolution", state);

    // Atualiza no banco se status mudou
    if (status !== whatsapp.status) {
      await whatsapp.update({ status });
    }

    return res.json({ 
      status, 
      state,
      instance: statusResponse.data 
    });
  } catch (error) {
    logger.error(`Erro ao verificar status: ${error}`);
    return res.status(500).json({ 
      error: "Erro ao verificar status",
      details: error.message 
    });
  }
}
```

#### 3. Novo Endpoint: Reiniciar Instância
**Arquivo**: `backend/src/controllers/WhatsAppController.ts`

```typescript
/**
 * Reinicia instância e gera novo QR Code
 * Endpoint: POST /whatsapp/:id/restart
 */
static async restartInstance(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    const whatsapp = await Whatsapp.findByPk(id);
    
    if (!whatsapp) {
      return res.status(404).json({ error: "WhatsApp não encontrado" });
    }

    const provider = WhatsAppProvider.getInstance();
    const sessionId = whatsapp.id.toString();

    // Chama endpoint /instance/restart/{instance}
    const restartResponse = await provider.httpEvolution.post(
      `/instance/restart/${encodeURIComponent(sessionId)}`
    );

    const qrCode = restartResponse.data?.base64 || restartResponse.data?.code;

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

    return res.json({ 
      qrcode: qrCode,
      status: ChannelStatus.QRCODE 
    });
  } catch (error) {
    logger.error(`Erro ao reiniciar instância: ${error}`);
    return res.status(500).json({ 
      error: "Erro ao reiniciar instância",
      details: error.message 
    });
  }
}
```

### Frontend

#### 1. Serviços Atualizados
**Arquivo**: `frontend/src/service/sessoesWhatsapp.js`

```javascript
/**
 * Gera novo QR Code via Evolution API
 */
export function GenerateQrCode(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/qrcode`,
    method: 'get'
  })
}

/**
 * Verifica status da conexão
 */
export function CheckConnectionStatus(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/connection-status`,
    method: 'get'
  })
}

/**
 * Reinicia instância e gera novo QR
 */
export function RestartInstance(whatsappId) {
  return request({
    url: `/whatsapp/${whatsappId}/restart`,
    method: 'post'
  })
}
```

#### 2. Modal de QR Code Melhorado
**Arquivo**: `frontend/src/pages/sessaoWhatsapp/ModalQrCode.vue`

```vue
<template>
  <q-dialog 
    :value="abrirModalQR"
    @hide="fecharModalQrModal"
    persistent
    maximized
  >
    <q-card style="min-width: 400px; max-width: 500px;">
      <!-- Header -->
      <q-card-section class="bg-primary text-white">
        <div class="row items-center justify-between">
          <div class="text-h6">
            <q-icon name="qr_code" class="q-mr-sm" />
            Conectar WhatsApp
          </div>
          <q-btn 
            round 
            flat 
            dense 
            color="white" 
            icon="close" 
            @click="fecharModalQrModal" 
          />
        </div>
      </q-card-section>

      <!-- Status Badge -->
      <q-card-section class="q-pb-none">
        <q-badge 
          :color="statusBadge.color" 
          class="full-width q-py-sm"
          text-color="white"
        >
          <q-icon :name="statusBadge.icon" class="q-mr-xs" />
          {{ statusBadge.text }}
        </q-badge>
      </q-card-section>

      <!-- QR Code Area -->
      <q-card-section class="text-center q-pa-lg">
        <!-- Loading State -->
        <div v-if="modalState === 'LOADING'" class="q-pa-xl">
          <q-spinner-gears size="80px" color="primary" />
          <div class="q-mt-md text-subtitle1">Gerando QR Code...</div>
        </div>

        <!-- Error State -->
        <div v-else-if="modalState === 'ERROR'" class="q-pa-xl">
          <q-icon name="error_outline" size="80px" color="negative" />
          <div class="q-mt-md text-subtitle1 text-negative">
            {{ errorMessage }}
          </div>
          <q-btn 
            color="primary" 
            label="Tentar Novamente" 
            class="q-mt-md"
            @click="solicitarQrCode"
          />
        </div>

        <!-- QR Code Display -->
        <div v-else-if="modalState === 'READY' || modalState === 'EXPIRED'">
          <img 
            v-if="cQrcode"
            :src="cQrcode"
            alt="QR Code"
            class="qrcode-image"
            :class="{ 'qrcode-expired': modalState === 'EXPIRED' }"
          />
          
          <div v-if="modalState === 'EXPIRED'" class="q-mt-md text-warning">
            <q-icon name="warning" class="q-mr-xs" />
            QR Code expirado. Gerando novo...
          </div>

          <div class="q-mt-md text-caption text-grey-7">
            Escaneie o QR Code com seu WhatsApp
          </div>

          <!-- Timer -->
          <div class="q-mt-md">
            <q-linear-progress 
              :value="qrProgress" 
              color="primary" 
              size="8px"
              stripe
            />
            <div class="q-mt-xs text-caption">
              Expira em: {{ qrTimer }}s
            </div>
          </div>
        </div>

        <!-- Connecting State -->
        <div v-else-if="modalState === 'CONNECTING'" class="q-pa-xl">
          <q-spinner-radio color="positive" size="80px" />
          <div class="q-mt-md text-subtitle1">
            Conectando ao WhatsApp...
          </div>
          <div class="q-mt-sm text-caption text-grey-7">
            Aguarde enquanto a conexão é estabelecida
          </div>
        </div>

        <!-- Connected State -->
        <div v-else-if="modalState === 'CONNECTED'" class="q-pa-xl">
          <q-icon name="check_circle" size="80px" color="positive" />
          <div class="q-mt-md text-subtitle1 text-positive">
            Conectado com sucesso!
          </div>
          <div class="q-mt-sm text-caption text-grey-7">
            Você será redirecionado em breve...
          </div>
        </div>
      </q-card-section>

      <!-- Actions -->
      <q-card-actions class="q-pa-md" align="center">
        <q-btn 
          v-if="modalState === 'READY' || modalState === 'EXPIRED'"
          color="primary" 
          outline 
          rounded
          @click="solicitarQrCode"
          icon="refresh"
          label="Novo QR Code"
        />
        <q-btn 
          v-if="modalState !== 'CONNECTED'"
          color="negative" 
          flat 
          rounded
          @click="fecharModalQrModal"
          label="Cancelar"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { GenerateQrCode, CheckConnectionStatus } from 'src/service/sessoesWhatsapp'

export default {
  name: 'ModalQrCode',
  props: {
    abrirModalQR: {
      type: Boolean,
      default: false
    },
    channel: {
      type: Object,
      default: () => ({
        id: null,
        qrcode: '',
        status: 'DISCONNECTED'
      })
    }
  },
  data() {
    return {
      modalState: 'LOADING', // LOADING, READY, EXPIRED, CONNECTING, CONNECTED, ERROR
      errorMessage: '',
      qrTimer: 30,
      qrProgress: 1,
      pollingInterval: null,
      timerInterval: null
    }
  },
  watch: {
    abrirModalQR(newVal) {
      if (newVal) {
        this.iniciarFluxoQrCode()
      } else {
        this.limparIntervalos()
      }
    },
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
  },
  computed: {
    cQrcode() {
      return this.channel?.qrcode
    },
    statusBadge() {
      const states = {
        LOADING: { color: 'blue', icon: 'hourglass_empty', text: 'Carregando...' },
        READY: { color: 'positive', icon: 'qr_code', text: 'QR Code Pronto' },
        EXPIRED: { color: 'warning', icon: 'warning', text: 'QR Code Expirado' },
        CONNECTING: { color: 'info', icon: 'sync', text: 'Conectando...' },
        CONNECTED: { color: 'positive', icon: 'check_circle', text: 'Conectado!' },
        ERROR: { color: 'negative', icon: 'error', text: 'Erro' }
      }
      return states[this.modalState] || states.LOADING
    }
  },
  methods: {
    async iniciarFluxoQrCode() {
      this.modalState = 'LOADING'
      await this.solicitarQrCode()
      this.iniciarPolling()
    },
    
    async solicitarQrCode() {
      try {
        this.modalState = 'LOADING'
        
        // Chama backend para gerar QR
        await GenerateQrCode(this.channel.id)
        
        // Aguarda atualização via socket
        await new Promise(resolve => setTimeout(resolve, 2000))
        
        this.modalState = 'READY'
        this.iniciarTimer()
      } catch (error) {
        console.error('Erro ao gerar QR Code:', error)
        this.modalState = 'ERROR'
        this.errorMessage = error.response?.data?.error || 'Erro ao gerar QR Code. Tente novamente.'
      }
    },
    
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
    },
    
    async iniciarPolling() {
      // Verifica status a cada 3 segundos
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
    },
    
    limparIntervalos() {
      if (this.timerInterval) {
        clearInterval(this.timerInterval)
        this.timerInterval = null
      }
      if (this.pollingInterval) {
        clearInterval(this.pollingInterval)
        this.pollingInterval = null
      }
    },
    
    fecharModalQrModal() {
      this.limparIntervalos()
      this.modalState = 'LOADING'
      this.$emit('update:abrirModalQR', false)
    }
  },
  beforeDestroy() {
    this.limparIntervalos()
  }
}
</script>

<style lang="scss" scoped>
.qrcode-image {
  max-width: 300px;
  max-height: 300px;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  padding: 10px;
  
  &.qrcode-expired {
    opacity: 0.5;
    filter: grayscale(100%);
  }
}
</style>
```

#### 3. Integração com Socket para Atualizações em Tempo Real

O socket já está configurado em `frontend/src/utils/socket.js`. Precisamos garantir que o modal escute os eventos de atualização.

```javascript
// No mounted() do ModalQrCode.vue
mounted() {
  // Escuta atualizações de QR code via socket
  this.socket = this.$socket
  if (this.socket) {
    this.socket.on(`${this.channel.tenantId}:whatsappSession`, (data) => {
      if (data.action === 'qrcode' && data.session.id === this.channel.id) {
        // QR code atualizado
        this.$store.commit('UPDATE_WHATSAPPS', data.session)
      }
      if (data.action === 'update' && data.session.id === this.channel.id) {
        // Status atualizado
        this.$store.commit('UPDATE_WHATSAPPS', data.session)
      }
    })
  }
}
```

## 📋 Roteamento Backend

Adicionar as novas rotas em `backend/src/routes/whatsappRoutes.ts`:

```typescript
import express from 'express';
import WhatsAppController from '../controllers/WhatsAppController';

const router = express.Router();

// ... rotas existentes ...

// Novas rotas para QR Code
router.get('/:id/qrcode', WhatsAppController.generateQrCode);
router.get('/:id/connection-status', WhatsAppController.checkConnectionStatus);
router.post('/:id/restart', WhatsAppController.restartInstance);

export default router;
```

## ✅ Checklist de Implementação

- [ ] Backend: Implementar endpoint `GET /whatsapp/:id/qrcode`
- [ ] Backend: Implementar endpoint `GET /whatsapp/:id/connection-status`
- [ ] Backend: Implementar endpoint `POST /whatsapp/:id/restart`
- [ ] Backend: Adicionar rotas no arquivo de rotas
- [ ] Frontend: Atualizar serviços em `sessoesWhatsapp.js`
- [ ] Frontend: Reescrever `ModalQrCode.vue` com novos estados
- [ ] Frontend: Implementar polling para atualização automática
- [ ] Frontend: Implementar timer de expiração do QR
- [ ] Frontend: Integrar socket para atualizações em tempo real
- [ ] Testar fluxo completo de geração e conexão

## 🧪 Cenários de Teste

1. **Geração de QR Code**: Usuário clica em "Conectar" → Modal abre → QR é gerado
2. **Expiração do QR**: Timer chega a 0 → Novo QR é gerado automaticamente
3. **Conexão com Sucesso**: Usuário escaneia → Status muda para CONNECTED → Modal fecha
4. **Erro na Geração**: Erro na API → Mensagem de erro é exibida → Botão de retry
5. **Atualização em Tempo Real**: Webhook envia novo QR → Modal atualiza automaticamente

## 📝 Notas Importantes

1. **QR Code Expiração**: QR codes do WhatsApp expiram em aproximadamente 30 segundos
2. **Pooling vs Websocket**: Usamos ambos - websocket para atualizações imediatas e polling como fallback
3. **Estado do Modal**: O modal deve manter seu estado interno independentemente do estado do canal
4. **Limpeza de Recursos**: Sempre limpar intervals e event listeners ao destruir o componente
5. **Tratamento de Erros**: Sempre exibir mensagens de erro amigáveis ao usuário
