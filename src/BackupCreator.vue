<script setup lang="ts">
import { ref } from 'vue'
import { backupFile, backupFilename, download } from './backup'
import { putSettings, readFinanceData, type FinanceData } from './database'

const props = withDefaults(defineProps<{ db: IDBDatabase; data: FinanceData; label?: string }>(), { label: 'Создать JSON-копию' })
const emit = defineEmits<{ refresh: [] }>()
const awaitingConfirmation = ref(false)
const busy = ref(false)
const message = ref('')

function createBackup() {
  if (!props.data.settings || busy.value) return
  try {
    // This remains synchronous with the tap, as required by iOS download UI.
    const createdAt = new Date()
    const snapshot = { ...props.data, settings: { ...props.data.settings, lastBackupAt: createdAt.toISOString() } }
    download(backupFile(snapshot), backupFilename(createdAt))
    awaitingConfirmation.value = true
    message.value = 'Файл сформирован. Сохраните его в «Файлы» и проверьте, что он там появился.'
  } catch {
    message.value = 'Не удалось сформировать копию. Попробуйте ещё раз.'
  }
}

async function confirmSaved() {
  if (busy.value || !awaitingConfirmation.value) return
  busy.value = true
  try {
    const latest = await readFinanceData(props.db)
    if (!latest.settings) throw new Error('Настройки недоступны')
    await putSettings(props.db, { ...latest.settings, lastBackupAt: new Date().toISOString() })
    awaitingConfirmation.value = false
    message.value = 'Сохранение копии подтверждено.'
    emit('refresh')
  } catch {
    message.value = 'Не удалось сохранить отметку. Проверьте файл и попробуйте ещё раз.'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="backup-creator">
    <button class="secondary" type="button" :disabled="busy" @click="createBackup">{{ label }}</button>
    <p v-if="message" class="backup-message" role="status">{{ message }}</p>
    <button v-if="awaitingConfirmation" class="secondary" type="button" :disabled="busy" @click="confirmSaved">Я сохранил копию</button>
  </div>
</template>
