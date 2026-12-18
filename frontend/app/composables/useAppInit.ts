import type { ComputedRef } from 'vue'
import { LoggerFactory, AjaxError, LoadDataType, useB24Helper } from '@bitrix24/b24jssdk'
import type { B24Frame } from '@bitrix24/b24jssdk'
import type { Locale } from 'vue-i18n'
import type { LocaleObject } from '@nuxtjs/i18n'

export interface ProcessErrorData {
  description?: string
  isShowClearError?: boolean
  clearErrorHref?: string
  clearErrorTitle?: string
  homePageIsHide?: boolean
  homePageHref?: string
  homePageTitle?: string
}

const { initB24Helper, getB24Helper, destroyB24Helper } = useB24Helper()

/**
 * Composable handling application initialization
 * Coordinates data loading via batch request
 */
export const useAppInit = (loggerTitle?: string) => {
  const $logger = LoggerFactory.createForBrowser(
    loggerTitle ?? 'App',
    import.meta.dev
  )

  // Stores
  const user = useUserStore()
  const api = useApiStore()

  /**
   * Initialize application data
   * Performs batch request and updates all stores
   */
  async function initApp(
    $b24: B24Frame,
    localesI18n: ComputedRef<LocaleObject[]>,
    setLocale: (locale: Locale) => Promise<void>
  ) {
    $logger.info('InitApp start')
    await initLang($b24, localesI18n, setLocale)

    await initB24Helper(
      $b24,
      [
        LoadDataType.App,
        LoadDataType.Profile
      ]
    )
    const profile = getB24Helper().profileInfo

    // Update stores with received data
    user.initFromBatch({
      id: profile?.data.id ?? undefined,
      name: profile?.data.name ?? undefined,
      lastName: profile?.data.lastName ?? undefined,
      isAdmin: profile?.data.isAdmin
    })

    await api.init($b24)

    $logger.info('InitApp stop')
  }

  async function initLang(
    $b24: B24Frame,
    localesI18n: ComputedRef<LocaleObject[]>,
    setLocale: (locale: Locale) => Promise<void>
  ) {
    const b24CurrentLang = $b24.getLang()
    if (localesI18n.value.filter(i => i.code === b24CurrentLang).length > 0) {
      await setLocale(b24CurrentLang as Locale)
      $logger.debug('setLocale', { lang: b24CurrentLang })
    } else {
      $logger.warning('Locale is not supported', { lang: b24CurrentLang })
    }
  }

  function processErrorGlobal(
    error: unknown | string | Error,
    processErrorData?: ProcessErrorData
  ) {
    $logger.error('Application error', { error })

    let statusMessage = 'Error'
    let message: string
    let statusCode = 404

    if (error instanceof AjaxError) {
      statusCode = error.status
      statusMessage = error.name
      message = `${error.message}`
    } else if (error instanceof Error) {
      message = error.message
    } else {
      message = error as string
    }

    showError({
      statusCode,
      statusMessage,
      message,
      data: Object.assign({}, (processErrorData ?? {})),
      cause: error,
      fatal: true
    })
  }

  return {
    $logger,
    initApp,
    initLang,
    destroyB24Helper,
    processErrorGlobal
  }
}
