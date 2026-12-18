<script setup lang="ts">
import type { B24Frame } from '@bitrix24/b24jssdk'
import type { CustomerInfo, PhoneInfo } from '#shared/types/phone'
import { loadCustomerContext } from '~/utils/customerContext'
import { installationRecovery } from '~/utils/installationRecovery'

const props = defineProps<{ embedded?: boolean }>()
const { locales, setLocale } = useI18n()
const { initApp, processErrorGlobal, destroyB24Helper } = useAppInit('PhoneWorkspace')
const { $initializeB24Frame } = useNuxtApp()
const api = useApiStore()
const user = useUserStore()
const installationRequired = ref(false)
let frame: B24Frame | null = null
let disposed = false
const ready = ref(false)
const loading = ref(false)
const phone = ref('')
const result = ref<PhoneInfo | null>(null)
const searchError = ref('')
const crmError = ref(false)
const partial = ref(false)
const customers = ref<CustomerInfo[]>([])
const phoneResults = ref<Record<string, { info?: PhoneInfo, error?: string }>>({})
const phoneCount = computed(() => customers.value.reduce((sum, item) => sum + item.phones.length, 0))
const errorKey = (error: unknown) => {
  const status = (error as { statusCode?: number }).statusCode
  return status === 400 ? 'invalidPhone' : status === 429 ? 'rateLimited' : 'lookupFailed'
}
async function lookup() {
  if (loading.value || !phone.value.trim()) return
  loading.value = true
  searchError.value = ''
  result.value = null
  try { result.value = await api.lookupPhone(phone.value) }
  catch (error) { searchError.value = errorKey(error) }
  finally { loading.value = false; await resize() }
}
async function resize() {
  await nextTick()
  if (!disposed && props.embedded) await frame?.parent.fitWindow()
}
async function loadCrm() {
  if (!frame) return
  loading.value = true
  crmError.value = false
  customers.value = []
  phoneResults.value = {}
  try {
    const context = await loadCustomerContext(frame.placement.title, frame.placement.options, async (method, params) => {
      const response = await frame!.actions.v2.call.make({ method, params })
      if (!response.isSuccess) throw new Error('CRM_READ_FAILED')
      return response.getData()?.result
    })
    if (disposed) return
    customers.value = context.customers
    partial.value = context.partial
    // Sequential and deduplicated: avoid bursting into provider/portal limits.
    const phones = [...new Set(context.customers.flatMap(customer => customer.phones.map(item => item.value)))]
    for (const value of phones) {
      if (disposed) break
      try { phoneResults.value[value] = { info: await api.lookupPhone(value) } }
      catch (error) { phoneResults.value[value] = { error: errorKey(error) } }
      await resize()
    }
  } catch { crmError.value = true }
  finally { loading.value = false; await resize() }
}
onMounted(async () => {
  try {
    frame = await $initializeB24Frame()
    await initApp(frame, locales, setLocale)
    if (disposed) return
    ready.value = true
    if (props.embedded) await loadCrm()
  } catch (error) {
    if (disposed) return
    const recovery = installationRecovery(error, user.isAdmin)
    if (recovery === 'install') {
      await navigateTo('/install', { replace: true })
      return
    }
    if (recovery === 'administrator') {
      installationRequired.value = true
      return
    }
    processErrorGlobal(error)
  }
})
onUnmounted(() => { disposed = true; destroyB24Helper() })
</script>

<template>
  <div class="mx-auto w-full max-w-5xl space-y-6 p-1 sm:p-3">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <B24Badge color="air-primary" :label="$t('phone.badge')" class="mb-3" />
        <ProseH1 class="mb-2">{{ $t('phone.title') }}</ProseH1>
        <ProseP accent="less" class="mb-0 max-w-2xl">{{ $t('phone.subtitle') }}</ProseP>
      </div>
      <B24Button v-if="embedded && ready" color="air-secondary" :label="$t('phone.refresh')" :loading="loading" @click="loadCrm" />
    </div>
    <B24Alert v-if="installationRequired" color="air-secondary" :title="$t('phone.installationRequired')" :description="$t('phone.installationRequiredHint')" />
    <B24Skeleton v-else-if="!ready" class="h-48 w-full" />
    <template v-else>
      <B24Alert v-if="crmError" color="air-primary-alert" :title="$t('phone.crmError')" :description="$t('phone.crmErrorHint')" />
      <B24Alert v-if="partial" color="air-secondary" :title="$t('phone.partial')" />
      <template v-if="embedded && !crmError">
        <ProseH3>{{ $t('phone.crmPhones', { count: phoneCount }) }}</ProseH3>
        <div v-for="customer in customers" :key="customer.key" class="space-y-3">
          <div class="flex flex-wrap items-center gap-3">
            <B24Avatar :text="(customer.name || '?').slice(0, 1)" size="md" />
            <div>
              <ProseH3 class="mb-0">{{ customer.name || $t('phone.incomingCall') }}</ProseH3>
              <ProseP small accent="less" class="mb-0">{{ $t(`phone.kinds.${customer.kind}`) }}{{ customer.position ? ` · ${customer.position}` : '' }}</ProseP>
              <ProseP v-for="email in customer.emails" :key="email" small class="mb-0 break-all">{{ email }}</ProseP>
            </div>
          </div>
          <ProseP v-if="!customer.phones.length" small accent="less">{{ $t('phone.noPhones') }}</ProseP>
          <div v-for="(item, index) in customer.phones" :key="`${item.value}:${index}`">
            <PhoneResult v-if="phoneResults[item.value]?.info" :info="phoneResults[item.value]!.info!" />
            <B24Alert v-else-if="phoneResults[item.value]?.error" color="air-primary-alert" :title="item.value" :description="$t(`phone.${phoneResults[item.value]!.error}`)" />
            <B24Skeleton v-else class="h-40 w-full" />
          </div>
        </div>
      </template>
      <B24Card variant="outline">
        <ProseH3 class="mb-1">{{ $t('phone.checkNumber') }}</ProseH3>
        <ProseP small accent="less">{{ $t('phone.inputHint') }}</ProseP>
        <div class="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
          <B24FormField :label="$t('phone.number')" class="flex-1">
            <B24Input v-model="phone" type="tel" autocomplete="off" :placeholder="$t('phone.placeholder')" class="w-full" :maxlength="100" @keydown.enter="lookup" />
          </B24FormField>
          <B24Button :label="$t('phone.check')" :loading="loading" :disabled="!phone.trim()" color="air-primary" @click="lookup" />
        </div>
      </B24Card>
      <B24Alert v-if="searchError" color="air-primary-alert" :title="$t(`phone.${searchError}`)" />
      <PhoneResult v-if="result" :info="result" />
      <B24Alert color="air-secondary" :title="$t('phone.precisionTitle')" :description="$t('phone.precisionHint')" />
      <ProseP small accent="less" class="text-center">{{ $t('phone.privacy') }}</ProseP>
    </template>
  </div>
</template>
