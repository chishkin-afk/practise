<!-- A CRM card supplies its own navigation; this layout only wraps the widget. -->
<template>
  <B24SidebarLayout
    :use-light-content="false"
    :b24ui="{
      pageWrapper: 'flex flex-col min-h-full px-0',
      container: 'p-0 lg:p-0 mt-0'
    }"
  >
    <slot />
  </B24SidebarLayout>
</template>
