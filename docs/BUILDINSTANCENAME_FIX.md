# Fix: buildInstanceName - Priorizar nome do canal em vez de ID

## Problema

Ao criar um canal WhatsApp com nome "MARK01" (ID=1), a Evolution API estava criando uma instância com nome "1" ou "8" em vez de "MARK01". Isso causava problemas ao reiniciar a instância, pois o sistema tentava reiniciar "1" ou "8" em vez de "MARK01".

### Causa Raiz

O método `buildInstanceName` em `WhatsAppProvider.ts` estava usando a ordem errada de prioridade:

```typescript
// ❌ ANTES (incorreto)
private buildInstanceName(config: SessionConfig): string {
  const desired = config.metadata?.sessionId || config.metadata?.whatsappId || config.name;
  return String(desired ?? `${config.tenantId}-${Date.now()}`);
}
```

A ordem de prioridade era:
1. `config.metadata?.sessionId`
2. `config.metadata?.whatsappId` ← **PROBLEMA: ID numérico do canal**
3. `config.name` ← **CORRETO: Nome do canal (ex: "MARK01")**

Como o `StartWhatsAppSession.ts` define `metadata: { whatsappId: whatsapp.id }`, o `buildInstanceName` estava usando o ID numérico (1, 8, etc.) em vez do nome do canal ("MARK01").

## Solução

Alterar a ordem de prioridade no `buildInstanceName` para priorizar `config.name`:

```typescript
// ✅ DEPOIS (correto)
private buildInstanceName(config: SessionConfig): string {
  // ✅ CORRIGIDO: Prioriza config.name (nome do canal) em vez de metadata.whatsappId (ID numérico)
  // Isso garante que o canal "MARK01" crie a instância "MARK01" e não "1" ou "8"
  const desired = config.name || config.metadata?.sessionId || config.metadata?.whatsappId;
  return String(desired ?? `${config.tenantId}-${Date.now()}`);
}
```

A nova ordem de prioridade é:
1. `config.name` ← **PRIORIDADE: Nome do canal (ex: "MARK01")**
2. `config.metadata?.sessionId`
3. `config.metadata?.whatsappId`

## Impacto

### Antes da correção:
- Criar canal "MARK01" (ID=1) → Instância Evolution criada com nome "1"
- Reiniciar instância → Sistema tenta reiniciar "1" em vez de "MARK01"

### Depois da correção:
- Criar canal "MARK01" (ID=1) → Instância Evolution criada com nome "MARK01" ✅
- Reiniciar instância → Sistema reinicia "MARK01" corretamente ✅

## Arquivos Modificados

1. `backend/src/providers/WhatsAppProvider.ts` - Linha 128-131
   - Alterou ordem de prioridade no método `buildInstanceName`

## Testes Recomendados

1. Criar um novo canal WhatsApp com nome "TESTE01"
2. Verificar se a instância Evolution foi criada com nome "TESTE01"
3. Reiniciar a instância
4. Verificar se o sistema reinicia a instância "TESTE01" (não cria uma nova)

## Relacionado

- Documentação completa: `docs/QR_CODE_MODAL_IMPLEMENTATION_COMPLETE.md`
- Plano de arquitetura: `docs/QR_CODE_MODAL_IMPROVEMENT_PLAN.md`
