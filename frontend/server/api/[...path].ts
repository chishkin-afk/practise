// Same-origin backend access in both development and production.
// The upstream is server configuration, never supplied by the browser.
export default defineEventHandler(event => {
  const upstream = (process.env.SERVER_HOST || 'http://api:8000').replace(/\/+$/, '')
  const requestUrl = getRequestURL(event)
  return proxyRequest(event, `${upstream}${requestUrl.pathname}${requestUrl.search}`)
})
