<script setup lang="ts">
import type { PhoneInfo } from '#shared/types/phone'

definePageMeta({ layout: 'clear' })
const { t, setLocale } = useI18n()
await setLocale('ru')
useHead({ title: () => t('phone.appName') })
const example: PhoneInfo = {
  input: '+44 20 7946 0018', number: '+442079460018', formatted: '+44 20 7946 0018', extension: null,
  country: 'GB', callingCode: '44', type: 'FIXED_LINE', region: null, city: null, operator: null,
  timezones: ['Europe/London'], timezone: 'Europe/London', utcOffset: null, timezoneSource: 'country',
  portability: 'unknown', enrichment: 'disabled', checkedAt: '2026-12-17T00:00:00Z'
}
</script>

<template>
  <B24DashboardPanel id="phone-demo" :b24ui="{ body: 'p-6 sm:p-10' }">
    <template #body>
      <div class="mx-auto w-full max-w-4xl space-y-6">
        <B24Badge color="air-primary" :label="$t('phone.badge')" />
        <ProseH1>{{ $t('phone.title') }}</ProseH1>
        <ProseP accent="less">{{ $t('phone.subtitle') }}</ProseP>
        <B24Alert color="air-secondary" :title="$t('phone.demoTitle')" :description="$t('phone.demoHint')" />
        <PhoneResult :info="example" />
        <B24Alert color="air-secondary" :title="$t('phone.precisionTitle')" :description="$t('phone.precisionHint')" />
      </div>
    </template>
  </B24DashboardPanel>
</template>
