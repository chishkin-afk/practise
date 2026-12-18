import type { PhoneInfo } from '#shared/types/phone'
import type { B24Frame } from '@bitrix24/b24jssdk'
import { withoutTrailingSlash } from 'ufo'

export const useApiStore = defineStore(
  'api',
  () => {
    let $b24: null | B24Frame = null
    const config = useRuntimeConfig()
    const apiUrl = withoutTrailingSlash(config.public.apiUrl)

    const tokenJWT = ref('')

    const isInitTokenJWT = computed(() => {
      return tokenJWT.value.length > 2
    })

    const $api = $fetch.create({
      baseURL: apiUrl,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    /**
     * Authorization header with the current JWT for protected backend routes.
     *
     * Note: the public lifecycle endpoints `/api/install` and `/api/getToken`
     * intentionally do NOT send this header — the JWT does not exist yet at
     * that point (it is issued by `/api/getToken`).
     *
     * @returns headers object with the `Authorization: Bearer <jwt>` entry
     */
    const authHeaders = (): HeadersInit => buildAuthHeaders(tokenJWT.value)

    const lookupPhone = async (phone: string): Promise<PhoneInfo> => {
      try {
        return await $api('/api/phone/lookup', { method: 'POST', headers: authHeaders(), body: { phone } })
      } catch (error: unknown) {
        // Refresh once after the one-hour JWT expires while the card remains open.
        if ((error as { statusCode?: number }).statusCode !== 401) throw error
        await reinitToken()
        return await $api('/api/phone/lookup', { method: 'POST', headers: authHeaders(), body: { phone } })
      }
    }

    const postInstall = async (data: Record<string, unknown>): Promise<Record<string, unknown>> => {
      return await $api('/api/install', {
        method: 'POST',
        body: JSON.stringify(data),
      })
    }

    const getToken = async (data: Record<string, unknown>): Promise<{ token: string }> => {
      return await $api('/api/getToken', {
        method: 'POST',
        body: JSON.stringify(data),
      })
    }

    const init = async (b24: B24Frame) => {
      $b24 = b24
      await reinitToken()
    }

    const reinitToken = async () => {
      if ($b24 === null) {
        throw new Error('useApiStore: call init($b24) before reinitToken()')
      }

      const authData = $b24.auth.getAuthData() || await $b24.auth.refreshAuth()

      const user = useUserStore()

      const response = await getToken({
        DOMAIN: withoutTrailingSlash(authData.domain).replace('https://', '').replace('http://', ''),
        PROTOCOL: authData.domain.includes('https://') ? 1 : 0,
        LANG: $b24.getLang(),
        APP_SID: $b24.getAppSid(),
        AUTH_ID: authData.access_token,
        AUTH_EXPIRES: authData.expires_in,
        REFRESH_ID: authData.refresh_token,
        REFRESH_TOKEN: authData.refresh_token,
        member_id: authData.member_id,
        user_id: user.id
      })

      tokenJWT.value = response.token
    }

    return {
      tokenJWT,
      isInitTokenJWT,
      init,
      lookupPhone,
      postInstall,
    }
  }
)
