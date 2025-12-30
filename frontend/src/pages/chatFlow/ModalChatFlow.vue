<template>
  <q-dialog
    :value="modalChatFlow"
    persistent
    @hide="fecharModal"
    @show="abrirModal"
  >
    <q-card
      class="q-pa-lg"
      style="width: 500px"
    >
      <q-card-section>
        <div class="text-h6">
          {{ chatFlow.isDuplicate ? 'Duplicar' : chatFlowEdicao.id ? 'Editar' : 'Criar' }} Fluxo
          <span v-if="chatFlow.isDuplicate">
            (Nome: {{ chatFlowEdicao.name }})
          </span>
        </div>
        <div
          v-if="chatFlow.isDuplicate"
          class="text-subtitle1"
        >
          Nome: {{ chatFlowEdicao.name }}
        </div>
      </q-card-section>

      <q-card-section>
        <q-input
          v-model="chatFlow.name"
          class="row col"
          dense
          label="Descrição"
          outlined
          rounded
        />

        <div class="row col q-mt-md">
          <q-input
            v-model="chatFlow.celularTeste"
            clearable
            class="full-width"
            dense
            hint="Deixe limpo para que a Auto resposta funcione. Caso contrário, irá funcionar somente para o número informado aqui."
            label="Número para Teste"
            outlined
            rounded
          />
        </div>

        <div class="row col q-mt-md">
          <q-checkbox
            v-model="chatFlow.isActive"
            label="Ativo"
          />
        </div>
      </q-card-section>

      <q-card-actions
        align="right"
        class="q-mt-md"
      >
        <q-btn
          class="q-mr-md"
          color="negative"
          label="Cancelar"
          rounded
          v-close-popup
        />
        <q-btn
          color="positive"
          label="Salvar"
          rounded
          @click="handleAutoresposta"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { CriarChatFlow, UpdateChatFlow } from 'src/service/chatFlow'
import { getDefaultFlow } from 'src/components/ccFlowBuilder/defaultFlow'

const userId = +localStorage.getItem('userId')

export default {
  name: 'ModalNovoChatFlow',
  props: {
    modalChatFlow: {
      type: Boolean,
      default: false
    },
    chatFlowEdicao: {
      type: Object,
      default: () => ({ id: null })
    }
  },
  data () {
    return {
      chatFlow: {
        name: null,
        userId,
        celularTeste: null,
        isActive: true
      }
    }
  },
  methods: {
    abrirModal () {
      if (this.chatFlowEdicao.id) {
        this.chatFlow = {
          ...this.chatFlowEdicao,
          userId
        }
      } else {
        this.chatFlow = {
          name: null,
          action: 0,
          userId,
          celularTeste: null,
          isActive: true
        }
      }
    },
    fecharModal () {
      this.chatFlow = {
        name: null,
        action: 0,
        userId,
        celularTeste: null,
        isActive: true
      }
      this.$emit('update:chatFlowEdicao', { id: null })
      this.$emit('update:modalChatFlow', false)
    },
    async handleAutoresposta () {
      if (this.chatFlow.id && !this.chatFlow?.isDuplicate) {
        const { data } = await UpdateChatFlow(this.chatFlow)
        this.$notificarSucesso('Fluxo editado.')
        this.$emit('chatFlow:editado', data)
      } else {
        const flow = { ...getDefaultFlow(), ...this.chatFlow, id: null }
        const { data } = await CriarChatFlow(flow)
        this.$notificarSucesso('Novo fluxo criado.')
        this.$emit('chatFlow:criada', data)
      }
      this.fecharModal()
    }
  }
}
</script>

<style lang="scss" scoped>
</style>
