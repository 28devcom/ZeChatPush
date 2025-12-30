<template>
  <div>
    <template v-if="ticketFocado.status != 'pending'">
      <div
        ref="menuFast"
        class="row absolute-full fit col-12"
      >
        <q-menu
          :target="$refs.menuFast"
          :key="cMensagensRapidas.length"
          :offset="[0, 5]"
          :value="textChat.startsWith('/') || visualizarMensagensRapidas"
          class="no-box-shadow no-shadow"
          fit
          max-height="400px"
          no-focus
          no-parent-event
          persistent
          square
          @hide="visualizarMensagensRapidas = false"
        >
          <q-list
            v-if="!cMensagensRapidas.length"
            class="no-shadow no-box-shadow"
            separator
            style="min-width: 100px"
          >
            <q-item>
              <q-item-section>
                <q-item-label class="text-negative text-bold">
                  Ops... Nada por aqui!
                </q-item-label>
                <q-item-label caption>
                  Cadastre suas mensagens na administração de sistema.
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>

          <q-list
            v-else
            class="no-shadow no-box-shadow"
            separator
            style="min-width: 100px"
          >
            <q-item
              v-for="resposta in cMensagensRapidas"
              :key="resposta.key"
              clickable
              v-close-popup
              @click="mensagemRapidaSelecionada(resposta.message)"
            >
              <q-item-section>
                <q-item-label class="text-bold">
                  {{ resposta.key }}
                </q-item-label>
                <q-item-label
                  caption
                  lines="2"
                >
                  {{ resposta.message }}
                </q-item-label>
              </q-item-section>
              <q-tooltip content-class="bg-padrao text-grey-9 text-bold">
                {{ resposta.message }}
              </q-tooltip>
            </q-item>
          </q-list>
        </q-menu>
      </div>

      <div
        class="row q-pb-md q-pt-sm bg-white justify-start items-center text-grey-9 relative-position"
        style="min-height: 80px"
      >
        <div
          v-if="isScheduleDate"
          class="row col-12 q-pa-sm"
        >
          <q-datetime-picker
            v-model="scheduleDate"
            bottom-slots
            color="primary"
            dense
            format24h
            hide-bottom-space
            label="Data/Hora Agendamento"
            mode="datetime"
            outlined
            rounded
            stack-label
            style="width: 300px"
          />
        </div>

        <template v-if="!isRecordingAudio">
          <q-btn
            v-if="$q.screen.width > 500 && ticketFocado.channel !== 'hub_facebook'"
            :color="$q.dark.isActive ? 'white' : ''"
            :disable="cDisableActions"
            class="bg-padrao btn-rounded q-mx-xs"
            dense
            flat
            icon="mdi-paperclip"
            @click="abrirEnvioArquivo"
          >
            <q-tooltip content-class="text-bold">
              Enviar arquivo
            </q-tooltip>
          </q-btn>

          <q-btn
            v-if="$q.screen.width > 500"
            :color="$q.dark.isActive ? 'white' : ''"
            :disable="cDisableActions"
            class="bg-padrao btn-rounded q-mx-xs"
            dense
            flat
            icon="mdi-emoticon-happy-outline"
          >
            <q-tooltip content-class="text-bold">
              Emoji
            </q-tooltip>
            <q-menu
              anchor="top right"
              self="bottom middle"
              :offset="[5, 40]"
            >
              <VEmojiPicker
                :emojisByRow="20"
                :showSearch="false"
                labelSearch="Localizar..."
                lang="pt-BR"
                style="width: 40vw"
                @select="onInsertSelectEmoji"
              />
            </q-menu>
          </q-btn>

          <q-btn
            v-if="$q.screen.width > 500"
            :color="$q.dark.isActive ? 'white' : ''"
            :disable="cDisableActions"
            class="bg-padrao btn-rounded q-mx-xs"
            dense
            flat
            icon="mdi-message-video"
            @click="handlSendLinkVideo"
          >
            <q-tooltip content-class="text-bold">
              Enviar link para videoconferencia
            </q-tooltip>
          </q-btn>

          <q-toggle
            v-model="sign"
            :color="sign ? 'positive' : 'black'"
            class="q-mx-sm q-ml-md"
            dense
            keep-color
            type="toggle"
            @input="handleSign"
          >
            <q-tooltip>
              {{ sign ? 'Desativar' : 'Ativar' }} Assinatura
            </q-tooltip>
          </q-toggle>

          <q-input
            v-show="!cMostrarEnvioArquivo"
            v-model="textChat"
            :disable="cDisableActions"
            :loading="loading"
            :value="textChat"
            ref="inputEnvioMensagem"
            id="inputEnvioMensagem"
            autogrow
            bg-color="grey-2"
            class="col-grow q-mx-xs text-grey-10 inputEnvioMensagem"
            color="grey-7"
            dense
            hide-bottom-space
            input-style="max-height: 30vh"
            outlined
            placeholder="Digita sua mensagem"
            rounded
            type="textarea"
            @keydown.exact.enter.prevent="() => textChat.trim().length ? enviarMensagem() : ''"
            @paste="handleInputPaste"
          >
            <template
              v-if="$q.screen.width < 500"
              v-slot:prepend
            >
              <q-btn
                :color="$q.dark.isActive ? 'white' : ''"
                :disable="cDisableActions"
                dense
                flat
                icon="mdi-emoticon-happy-outline"
                round
              >
                <q-tooltip content-class="text-bold">
                  Emoji
                </q-tooltip>
                <q-menu
                  anchor="top right"
                  self="bottom middle"
                  :offset="[5, 40]"
                >
                  <VEmojiPicker
                    :emojisByRow="20"
                    :showSearch="false"
                    labelSearch="Localizar..."
                    lang="pt-BR"
                    style="width: 40vw"
                    @select="onInsertSelectEmoji"
                  />
                </q-menu>
              </q-btn>
            </template>

            <template v-slot:append>
              <q-btn
                v-if="$q.screen.width < 500 && ticketFocado.channel !== 'hub_facebook'"
                :color="$q.dark.isActive ? 'white' : ''"
                :disable="cDisableActions"
                class="bg-padrao btn-rounded"
                dense
                flat
                icon="mdi-paperclip"
                round
                @click="abrirEnvioArquivo"
              >
                <q-tooltip content-class=" text-bold">
                  Enviar arquivo
                </q-tooltip>
              </q-btn>

              <q-btn
                dense
                flat
                icon="mdi-message-flash-outline"
                round
                @click="visualizarMensagensRapidas = !visualizarMensagensRapidas"
              >
                <q-tooltip content-class="text-bold">
                  Mensagens Rápidas
                </q-tooltip>
              </q-btn>
            </template>
          </q-input>

          <q-file
            v-show="cMostrarEnvioArquivo"
            v-model="arquivos"
            :accept="ticketFocado.channel === 'hub_instagram'
              ? '.jpeg, .png, .ico, .bmp, .webp, .*'
              : '.txt, .xml, .jpg, .png, image/jpeg, .pdf, .doc, .docx, .mp4, .ogg, .mp3, .xls, .xlsx, .jpeg, .rar, .zip, .ppt, .pptx, image/*'"
            :disable="cDisableActions"
            :loading="loading"
            :max-file-size="ticketFocado.channel === 'hub_instagram' ? 8388608 : 15485760"
            :max-files="5"
            :max-total-size="ticketFocado.channel === 'hub_instagram' ? 8388608 : 15485760"
            ref="PickerFileMessage"
            id="PickerFileMessage"
            append
            autogrow
            bg-color="blue-grey-1"
            class="col-grow q-mx-xs PickerFileMessage"
            dense
            input-style="max-height: 30vh"
            multiple
            outlined
            rounded
            use-chips
            @rejected="onRejectedFiles"
          />

          <q-btn
            v-if="textChat || cMostrarEnvioArquivo"
            ref="btnEnviarMensagem"
            :color="$q.dark.isActive ? 'white' : ''"
            :disabled="ticketFocado.status !== 'open'"
            class="bg-padrao btn-rounded q-mx-xs"
            flat
            icon="mdi-send"
            @click="enviarMensagem"
          >
            <q-tooltip content-class=" text-bold">
              Enviar Mensagem
            </q-tooltip>
          </q-btn>

          <q-btn
            v-if="!textChat && !cMostrarEnvioArquivo && !isRecordingAudio"
            :color="$q.dark.isActive ? 'white' : ''"
            :disabled="cDisableActions"
            class="bg-padrao btn-rounded q-mx-xs"
            flat
            icon="mdi-microphone"
            @click="handleSartRecordingAudio"
          >
            <q-tooltip content-class="text-bold">
              Enviar Áudio
            </q-tooltip>
          </q-btn>
        </template>

        <template v-else>
          <div class="full-width items-center row justify-end">
            <q-skeleton
              animation="pulse-y"
              class="col-grow q-mx-md"
              type="text"
            />
            <div
              v-if="isRecordingAudio"
              class="flex flex-center items-center"
              style="width: 200px"
            >
              <q-btn
                class="bg-padrao btn-rounded q-mx-xs"
                color="negative"
                flat
                icon="mdi-close"
                @click="handleCancelRecordingAudio"
              />
              <RecordingTimer
                :class="{ 'text-white': $q.dark.isActive }"
                class="text-bold"
              />
              <q-btn
                class="bg-padrao btn-rounded q-mx-xs"
                color="positive"
                flat
                icon="mdi-send-circle-outline"
                @click="handleStopRecordingAudio"
              />
            </div>
          </div>
        </template>

        <q-dialog
          v-model="abrirModalPreviewImagem"
          position="right"
          @hide="hideModalPreviewImagem"
          @show="showModalPreviewImagem"
        >
          <q-card
            class="q-pa-md"
            style="height: 90vh; min-width: 60vw; max-width: 60vw"
          >
            <q-card-section>
              <div class="text-h6">
                {{ urlMediaPreview.title }}
                <q-btn
                  class="float-right"
                  color="negative"
                  icon="close"
                  outline
                  round
                  @click="hideModalPreviewImagem"
                />
              </div>
            </q-card-section>
            <q-card-section>
              <q-img
                :src="urlMediaPreview.src"
                class="img-responsive mdi-image-auto-adjust q-uploader__file--img"
                spinner-color="white"
                style="height: 60vh; min-width: 55vw; max-width: 55vw"
              />
            </q-card-section>
            <q-card-actions align="center">
              <q-btn
                ref="qbtnPasteEnvioMensagem"
                color="primary"
                label="Enviar"
                v-close-popup
                @click="enviarMensagem"
                @keypress.enter.exact="enviarMensagem()"
              />
            </q-card-actions>
            <span class="row col text-caption text-blue-grey-10">
              * Confirmar envio: Enter
            </span>
            <span class="row col text-caption text-blue-grey-10">
              ** Cancelar: ESC
            </span>
          </q-card>
        </q-dialog>
      </div>
    </template>

    <template v-else>
      <div
        class="row q-pb-md q-pt-sm bg-white justify-center items-center text-grey-9 relative-position"
        style="min-height: 80px"
      >
        <q-btn
          class="text-bold"
          color="positive"
          icon="mdi-send-circle"
          label="Iniciar o atendimento"
          push
          rounded
          style="width: 250px"
          @click="iniciarAtendimento(ticketFocado)"
        />
      </div>
    </template>
  </div>
</template>

<script>
import { LocalStorage, uid } from 'quasar'
import mixinCommon from './mixinCommon'
import { EnviarMensagemTexto } from 'src/service/tickets'
import { EnviarMensagemHub } from 'src/service/hub'
import { VEmojiPicker } from 'v-emoji-picker' // @ts-ignore
import { mapGetters } from 'vuex'
import RecordingTimer from './RecordingTimer'
import MicRecorder from 'mic-recorder-to-mp3'
import mixinAtualizarStatusTicket from './mixinAtualizarStatusTicket'

const Mp3Recorder = new MicRecorder({
  bitRate: 128,
  encodeAfterRecord: true
})

export default {
  name: 'InputMensagem',
  mixins: [mixinAtualizarStatusTicket, mixinCommon],
  components: {
    VEmojiPicker,
    RecordingTimer
  },
  props: {
    replyingMessage: {
      type: Object,
      default: null
    },
    isScheduleDate: {
      type: Boolean,
      default: false
    },
    mensagensRapidas: {
      type: Array,
      default: () => []
    }
  },
  data () {
    return {
      loading: false,
      abrirFilePicker: false,
      abrirModalPreviewImagem: false,
      isRecordingAudio: false,
      urlMediaPreview: {
        title: '',
        src: ''
      },
      visualizarMensagensRapidas: false,
      arquivos: [],
      textChat: '',
      sign: false,
      scheduleDate: null
    }
  },
  computed: {
    ...mapGetters(['ticketFocado']),
    cMostrarEnvioArquivo () {
      return this.arquivos.length > 0
    },
    cDisableActions () {
      return this.isRecordingAudio || this.ticketFocado.status !== 'open'
    },
    cMensagensRapidas () {
      let search = this.textChat?.toLowerCase()
      if (search && search.trim().startsWith('/')) {
        search = search.replace('/', '')
      }
      return !search
        ? this.mensagensRapidas
        : this.mensagensRapidas.filter(r =>
          r.key.toLowerCase().indexOf(search) !== -1
        )
    }
  },
  methods: {
    openFilePreview (event) {
      const data = event.clipboardData.files[0]
      const urlImg = window.URL.createObjectURL(data)
      return urlImg
    },
    handleInputPaste (e) {
      if (!this.ticketFocado?.id) return
      if (e.clipboardData.files[0]) {
        this.textChat = ''
        this.arquivos = [e.clipboardData.files[0]]
        this.abrirModalPreviewImagem = true
        this.urlMediaPreview = {
          title: `Enviar imagem para ${this.ticketFocado?.contact?.name}`,
          src: this.openFilePreview(e)
        }
        this.$refs.inputEnvioMensagem.focus()
      }
    },
    mensagemRapidaSelecionada (mensagem) {
      this.textChat = mensagem
      setTimeout(() => {
        this.$refs.inputEnvioMensagem.focus()
      }, 300)
    },
    onInsertSelectEmoji (emoji) {
      const self = this
      const tArea = this.$refs.inputEnvioMensagem.$refs.input
      const startPos = tArea.selectionStart
      const endPos = tArea.selectionEnd
      const cursorPos = startPos
      const tmpStr = tArea.value

      if (!emoji.data) {
        return
      }

      self.txtContent = this.textChat
      self.txtContent = tmpStr.substring(0, startPos) +
        emoji.data +
        tmpStr.substring(endPos, tmpStr.length)
      this.textChat = self.txtContent

      setTimeout(() => {
        tArea.selectionStart = tArea.selectionEnd = cursorPos + emoji.data.length
      }, 10)
    },
    abrirEnvioArquivo (event) {
      this.textChat = ''
      this.abrirFilePicker = true
      this.$refs.PickerFileMessage.pickFiles(event)
    },
    async handleSartRecordingAudio () {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true })
        await Mp3Recorder.start()
        this.isRecordingAudio = true
      } catch (error) {
        this.isRecordingAudio = false
      }
    },
    async handleStopRecordingAudio () {
      const ticketId = this.ticketFocado.id
      this.loading = true
      try {
        const [, blob] = await Mp3Recorder.stop().getMp3()
        if (blob.size < 10000) {
          this.loading = false
          this.isRecordingAudio = false
          return
        }

        const formData = new FormData()
        const filename = `${new Date().getTime()}.mp3`
        formData.append('medias', blob, filename)
        formData.append('body', filename)
        formData.append('fromMe', true)
        formData.append('id', uid())
        if (this.isScheduleDate) {
          formData.append('scheduleDate', this.scheduleDate)
        }

        if (this.ticketFocado.channel.includes('hub')) {
          await EnviarMensagemHub(ticketId, formData)
        } else {
          await EnviarMensagemTexto(ticketId, formData)
        }

        this.arquivos = []
        this.textChat = ''
        this.$emit('update:replyingMessage', null)
        this.abrirFilePicker = false
        this.abrirModalPreviewImagem = false
        this.isRecordingAudio = false
        this.loading = false
        setTimeout(() => {
          this.scrollToBottom()
        }, 300)
      } catch (error) {
        this.isRecordingAudio = false
        this.loading = false
        this.$notificarErro('Ocorreu um erro!', error)
      }
    },
    async handleCancelRecordingAudio () {
      try {
        await Mp3Recorder.stop().getMp3()
        this.isRecordingAudio = false
        this.loading = false
      } catch (error) {
        this.$notificarErro('Ocorreu um erro!', error)
      }
    },
    prepararUploadMedia () {
      if (!this.arquivos.length) {
        throw new Error('Não existem arquivos para envio')
      }
      const formData = new FormData()
      formData.append('fromMe', true)
      formData.append('id', uid())
      this.arquivos.forEach(media => {
        formData.append('medias', media)
        formData.append('body', media.name)
        if (this.isScheduleDate) {
          formData.append('scheduleDate', this.scheduleDate)
        }
      })
      return formData
    },
    prepararMensagemTexto () {
      if (this.textChat.trim() === '') {
        throw new Error('Mensagem Inexistente')
      }

      if (this.textChat.trim() && this.textChat.trim().startsWith('/')) {
        let search = this.textChat.trim().toLowerCase()
        search = search.replace('/', '')
        const mensagemRapida = this.cMensagensRapidas.find(m =>
          m.key.toLowerCase() === search
        )
        if (mensagemRapida?.message) {
          this.textChat = mensagemRapida.message
        } else {
          const error = this.cMensagensRapidas.length > 1
            ? 'Várias mensagens rápidas encontradas. Selecione uma ou digite uma chave única da mensagem.'
            : '/ indica que você deseja enviar uma mensagem rápida, mas nenhuma foi localizada. Cadastre ou apague a / e digite sua mensagem.'
          this.$notificarErro(error)
          this.loading = false
          throw new Error(error)
        }
      }

      let mensagem = this.textChat.trim()
      const username = localStorage.getItem('username')
      if (username && this.sign) {
        mensagem = `*${username}*:\n ${mensagem}`
      }

      const message = {
        read: 1,
        fromMe: true,
        mediaUrl: '',
        body: mensagem,
        scheduleDate: this.isScheduleDate ? this.scheduleDate : null,
        quotedMsg: this.replyingMessage,
        id: uid()
      }

      if (this.isScheduleDate) {
        message.scheduleDate = this.scheduleDate
      }

      return message
    },
    async enviarMensagem () {
      if (this.isScheduleDate && !this.scheduleDate) {
        this.$notificarErro('Para agendar uma mensagem, informe o campo Data/Hora Agendamento.')
        return
      }

      this.loading = true
      const ticketId = this.ticketFocado.id
      const message = !this.cMostrarEnvioArquivo
        ? this.prepararMensagemTexto()
        : this.prepararUploadMedia()

      try {
        if (!this.cMostrarEnvioArquivo && !this.textChat) return

        if (this.ticketFocado.channel.includes('hub')) {
          await EnviarMensagemHub(ticketId, message)
        } else {
          await EnviarMensagemTexto(ticketId, message)
        }

        this.arquivos = []
        this.textChat = ''
        this.$emit('update:replyingMessage', null)
        this.abrirFilePicker = false
        this.abrirModalPreviewImagem = false
        setTimeout(() => {
          this.scrollToBottom()
        }, 300)
      } catch (error) {
        this.isRecordingAudio = false
        this.loading = false
        this.$notificarErro('Ocorreu um erro!', error)
      }

      this.isRecordingAudio = false
      this.loading = false
      setTimeout(() => {
        this.$refs.inputEnvioMensagem.focus()
      }, 300)
    },
    async handlSendLinkVideo () {
      const link = `https://meet.jit.si/${uid()}/${uid()}`
      let mensagem = link
      const username = localStorage.getItem('username')
      if (username && this.sign) {
        mensagem = `*${username}*:\n ${mensagem}`
      }

      const message = {
        read: 1,
        fromMe: true,
        mediaUrl: '',
        body: mensagem,
        scheduleDate: this.isScheduleDate ? this.scheduleDate : null,
        quotedMsg: this.replyingMessage,
        id: uid()
      }

      this.loading = true
      const ticketId = this.ticketFocado.id

      try {
        if (this.ticketFocado.channel.includes('hub')) {
          await EnviarMensagemHub(ticketId, message)
        } else {
          await EnviarMensagemTexto(ticketId, message)
        }

        setTimeout(() => {
          this.scrollToBottom()
        }, 200)
        setTimeout(() => {
          window.open(link, '_blank')
        }, 800)
      } catch (error) {
        this.loading = false
        this.$notificarErro('Ocorreu um erro!', error)
      }

      this.loading = false
    },
    handlerInputMensagem (v) {
      this.textChat = v.target.value
    },
    showModalPreviewImagem () {
      this.$nextTick(() => {
        setTimeout(() => {
          this.$refs.qbtnPasteEnvioMensagem.$el.focus()
        }, 20)
      })
    },
    hideModalPreviewImagem () {
      this.arquivos = []
      this.urlMediaPreview = {}
      this.abrirModalPreviewImagem = false
    },
    onRejectedFiles (rejectedEntries) {
      let message

      if (this.ticketFocado.channel === 'hub_instagram') {
        message = `Ops... Ocorreu um erro! <br>
    <ul>
    <li>Cada arquivo deve ter no máximo 8MB.</li>
    <li>Apenas arquivos nos formatos .jpeg, .png, .ico, .bmp, .webp e .* são aceitos.</li>
    </ul>`
      } else {
        message = `Ops... Ocorreu um erro! <br>
    <ul>
    <li>Cada arquivo deve ter no máximo 10MB.</li>
    <li>Em caso de múltiplos arquivos, o tamanho total (soma de todos) deve ser de até 30MB.</li>
    </ul>`
      }
      this.$q.notify({
        html: true,
        message,
        type: 'negative',
        progress: true,
        position: 'top',
        actions: [{
          icon: 'close',
          round: true,
          color: 'white'
        }]
      })
    },
    handleSign (state) {
      this.sign = state
      LocalStorage.set('sign', this.sign)
    }
  },
  mounted () {
    this.$root.$on(
      'mensagem-chat:focar-input-mensagem',
      () => this.$refs.inputEnvioMensagem.focus()
    )
    const self = this
    window.addEventListener('paste', self.handleInputPaste)
    if (![null, undefined].includes(LocalStorage.getItem('sign'))) {
      this.handleSign(LocalStorage.getItem('sign'))
    }
  },
  beforeDestroy () {
    const self = this
    window.removeEventListener('paste', self.handleInputPaste)
  },
  destroyed () {
    this.$root.$off('mensagem-chat:focar-input-mensagem')
  }
}
</script>

<style lang="sass" scoped>
@media (max-width: 850px)
  .inputEnvioMensagem,
  .PickerFileMessage
    width: 150px

@media (min-width: 851px), (max-width: 1360px)
  .inputEnvioMensagem,
  .PickerFileMessage
    width: 200px !important
</style>
