self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification('SupportDesk', {
    body: 'Une nouvelle notification est disponible dans votre espace.',
    tag: 'supportdesk-inbox',
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const inbox = new URL('/dashboard/notifications', self.location.origin)
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const client = windows.find((window) => new URL(window.url).origin === inbox.origin)
    if (client) {
      const navigated = await client.navigate(inbox.href)
      if (navigated) await navigated.focus()
    } else {
      await self.clients.openWindow(inbox.href)
    }
  })())
})
