<script setup lang="ts">
import type { PhoneInfo } from '#shared/types/phone'
import { phoneClock } from '~/utils/phoneClock'

const props = defineProps<{ info: PhoneInfo }>()
const { t, locale, te } = useI18n()
const toast = useToast()
const selectedZone = ref('auto')
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
watch(() => props.info, () => { selectedZone.value = 'auto' })
const zone = computed(() => selectedZone.value === 'auto' ? props.info.timezone : selectedZone.value)
const clock = computed(() => phoneClock(now.value, zone.value, props.info.utcOffset, locale.value))
const zoneItems = computed(() => [
  { label: t('phone.automatic'), value: 'auto' },
  ...props.info.timezones.map(value => ({ label: value.replaceAll('_', ' '), value }))
])
const country = computed(() => props.info.country ? new Intl.DisplayNames([locale.value], { type: 'region' }).of(props.info.country) : t('phone.unknown'))
const type = computed(() => te(`phone.types.${props.info.type}`) ? t(`phone.types.${props.info.type}`) : t('phone.unknown'))
const offsetLabel = computed(() => {
  const offset = props.info.utcOffset
  return offset === null ? '' : `UTC${offset >= 0 ? '+' : '-'}${String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')}:${String(Math.abs(offset) % 60).padStart(2, '0')}`
})
async function copy() {
  try {
    await navigator.clipboard.writeText(props.info.number + (props.info.extension ? ` ext. ${props.info.extension}` : ''))
    toast.add({ title: t('phone.copied'), color: 'air-primary-success' })
  } catch { toast.add({ title: t('phone.copyFailed'), color: 'air-primary-alert' }) }
}
</script>

<template>
  <B24Card variant="outline" class="overflow-hidden">
    <div class="flex flex-col gap-6 sm:flex-row sm:justify-between">
      <div class="min-w-0 flex-1">
        <ProseP small accent="less" class="mb-1">{{ country }} · {{ type }}</ProseP>
        <ProseH3 class="mb-4 break-words tabular-nums">{{ info.formatted }}</ProseH3>
        <div class="grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <ProseP small accent="less" class="mb-1">{{ $t('phone.region') }}</ProseP>
            <ProseP class="mb-0">{{ [info.region, info.city].filter(Boolean).join(', ') || $t('phone.unknown') }}</ProseP>
          </div>
          <div>
            <ProseP small accent="less" class="mb-1">{{ $t('phone.operator') }}</ProseP>
            <ProseP class="mb-0">{{ info.operator || $t('phone.unknown') }}</ProseP>
          </div>
          <div>
            <ProseP small accent="less" class="mb-1">{{ $t('phone.portability') }}</ProseP>
            <ProseP class="mb-0">{{ $t('phone.notChecked') }}</ProseP>
          </div>
          <div class="flex items-end">
            <B24Button color="air-secondary" size="sm" :label="$t('phone.copy')" @click="copy" />
          </div>
        </div>
      </div>
      <div class="rounded-2xl bg-slate-50 p-5 sm:w-64 sm:shrink-0">
        <ProseP small accent="less" class="mb-2">{{ $t('phone.localTime') }}</ProseP>
        <template v-if="clock">
          <div class="text-5xl font-semibold tracking-tight tabular-nums text-slate-900">{{ clock.time }}</div>
          <ProseP small class="mt-1 mb-3">{{ clock.date }}</ProseP>
          <B24Badge :color="clock.callable ? 'air-primary-success' : 'air-secondary'" :label="clock.callable ? $t('phone.callable') : $t('phone.later')" />
        </template>
        <ProseP v-else class="mb-3">{{ $t('phone.chooseZone') }}</ProseP>
        <ProseP small accent="less" class="mt-3 mb-0 break-words">{{ zone || offsetLabel || $t('phone.multipleZones') }}</ProseP>
      </div>
    </div>
    <B24FormField v-if="info.timezones.length > 1" :label="$t('phone.timezone')" :description="$t('phone.zoneHint')" class="mt-5">
      <B24Select v-model="selectedZone" :items="zoneItems" class="w-full sm:max-w-sm" />
    </B24FormField>
    <ProseP small accent="less" class="mt-4 mb-0">{{ selectedZone !== 'auto' ? $t('phone.manualSource') : $t(`phone.sources.${info.timezoneSource}`) }}</ProseP>
    <ProseP small accent="less" class="mt-2 mb-0">{{ $t(`phone.enrichment.${info.enrichment}`) }}</ProseP>
  </B24Card>
</template>
