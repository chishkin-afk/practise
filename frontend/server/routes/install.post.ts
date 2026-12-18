// Bitrix24 POSTs to the installer; B24Frame obtains auth from the parent iframe.
export default defineEventHandler(event => sendRedirect(event, '/install', 303))
