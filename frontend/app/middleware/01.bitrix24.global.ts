/** All application pages require a Bitrix24 iframe. */
export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) return
  try {
    const { $initializeB24Frame } = useNuxtApp()
    await $initializeB24Frame()
  } catch (error: unknown) {
    throw createError({
      statusCode: 404,
      statusMessage: error instanceof Error ? error.message : String(error),
      cause: error,
      fatal: true
    })
  }
})
