<template>
  <q-dialog
    v-model="abrirModalQR"
    persistent
    maximized
    @hide="fecharModalQrModal"
  >
    <q-card style="min-width: 400px; max-width: 500px;">
      <!-- Header -->
      <q-card-section class="bg-primary text-white">
        <div class="row items-center justify-between">
          <div class="text-h6">
            <q-icon
              name="qr_code"
              class="q-mr-sm"
            />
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
          <q-icon
            :name="statusBadge.icon"
            class="q-mr-xs"
          />
          {{ statusBadge.text }}
        </q-badge>
      </q-card-section>

      <!-- QR Code Area -->
      <q-card-section class="text-center q-pa-lg">
        <!-- Loading State -->
        <div
          v-if="modalState === 'LOADING'"
          class="q-pa-xl"
        >
          <q-spinner-gears
            size="80px"
            color="primary"
          />
          <div class="q-mt-md text-subtitle1">
            Gerando QR Code...
          </div>
        </div>

        <!-- Error State -->
        <div
          v-else-if="modalState === 'ERROR'"
          class="q-pa-xl"
        >
          <q-icon
            name="error_outline"
            size="80px"
            color="negative"
          />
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
          >

          <div
            v-if="modalState === 'EXPIRED'"
            class="q-mt-md text-warning"
          >
            <q-icon
              name="warning"
              class="q-mr-xs"
            />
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
        <div
          v-else-if="modalState === 'CONNECTING'"
          class="q-pa-xl"
        >
          <q-spinner-radio
            color="positive"
            size="80px"
          />
          <div class="q-mt-md text-subtitle1">
            Conectando ao WhatsApp...
          </div>
          <div class="q-mt-sm text-caption text-grey-7">
            Aguarde enquanto a conexão é estabelecida
          </div>
        </div>

        <!-- Connected State -->
        <div
          v-else-if="modalState === 'CONNECTED'"
          class="q-pa-xl"
        >
          <q-icon
            name="check_circle"
            size="80px"
            color="positive"
          />
          <div class="q-mt-md text-subtitle1 text-positive">
            Conectado com sucesso!
          </div>
          <div class="q-mt-sm text-caption text-grey-7">
            Você será redirecionado em breve...
          </div>
        </div>
      </q-card-section>

      <!-- Actions -->
      <q-card-section
        class="q-pa-md"
        align="center"
      >
        <q-btn
          v-if="modalState === 'READY' || modalState === 'EXPIRED'"
          color="primary"
          outline
          rounded
          icon="refresh"
          label="Novo QR Code"
          @click="solicitarQrCode"
        />
        <q-btn
          v-if="modalState !== 'CONNECTED'"
          color="negative"
          flat
          rounded
          label="Cancelar"
          @click="fecharModalQrModal"
        />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script>
import { GenerateQrCode, CheckConnectionStatus } from 'src/service/sessoesWhatsapp'
import { mapGetters } from 'vuex'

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
  data () {
    return {
      modalState: 'LOADING', // LOADING, READY, EXPIRED, CONNECTING, CONNECTED, ERROR
      errorMessage: '',
      qrTimer: 30,
      qrProgress: 1,
      pollingInterval: null,
      timerInterval: null
    }
  },
  computed: {
    ...mapGetters(['whatsapps']),
    cQrcode () {
      // Usa dados atualizados do store em vez da prop channel
      const channelFromStore = this.whatsapps.find(w => w.id === this.channel?.id)
      return channelFromStore?.qrcode || this.channel?.qrcode
    },
    statusBadge () {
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
  watch: {
    abrirModalQR (newVal) {
      if (newVal) {
        this.iniciarFluxoQrCode()
      } else {
        this.limparIntervalos()
      }
    },
    channel: {
      handler (newVal) {
        if (newVal?.status === 'CONNECTED') {
          this.modalState = 'CONNECTED'
          this.limparIntervalos()
          setTimeout(() => this.fecharModalQrModal(), 2000)
        }
      },
      deep: true
    }
  },
  beforeDestroy () {
    this.limparIntervalos()
  },
  methods: {
    async iniciarFluxoQrCode () {
      this.modalState = 'LOADING'
      await this.solicitarQrCode()
      this.iniciarPolling()
    },

    async solicitarQrCode () {
      try {
        this.modalState = 'LOADING'

        // Chama backend para gerar QR via Evolution API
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

    iniciarTimer () {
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

    async iniciarPolling () {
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

    limparIntervalos () {
      if (this.timerInterval) {
        clearInterval(this.timerInterval)
        this.timerInterval = null
      }
      if (this.pollingInterval) {
        clearInterval(this.pollingInterval)
        this.pollingInterval = null
      }
    },

    fecharModalQrModal () {
      this.limparIntervalos()
      this.modalState = 'LOADING'
      this.$emit('update:abrirModalQR', false)
    }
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
