<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('phone.appName') })
</script>

<template>
  <B24DashboardPanel id="phone-home" :b24ui="{ body: 'p-4 sm:p-5 scrollbar-transparent' }">
    <template #header>
      <B24DashboardNavbar :title="$t('phone.appName')" />
    </template>
    <template #body>
      <PhoneWorkspace />
    </template>
  </B24DashboardPanel>
</template>
