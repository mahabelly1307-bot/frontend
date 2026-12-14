import { useEffect, useState } from 'react'
import Pusher from 'pusher-js'
import api, { authorization } from './api'

export function useNotificationSocket(config, token, invalidate) {
  const [status, setStatus] = useState('offline')
  const key = config?.key
  const url = config?.url
  const channel = config?.channel

  useEffect(() => {
    if (!key || !url || !channel) return

    const address = new URL(url)
    const secure = address.protocol === 'wss:'
    const socket = new Pusher(key, {
      cluster: 'mt1',
      wsHost: address.hostname,
      wsPort: Number(address.port || 80),
      wssPort: Number(address.port || 443),
      forceTLS: secure,
      enabledTransports: ['ws', 'wss'],
      disableStats: true,
      channelAuthorization: {
        customHandler(params, callback) {
          api.post('/broadcasting/auth', {
            socket_id: params.socketId, channel_name: params.channelName,
          }, authorization(token))
            .then(({ data }) => callback(null, data))
            .catch((error) => callback(error, null))
        },
      },
    })

    const subscribed = socket.subscribe(channel)
    subscribed.bind('pusher:subscription_succeeded', () => {
      setStatus('online')
      invalidate()
    })
    subscribed.bind('pusher:subscription_error', () => setStatus('offline'))
    subscribed.bind('notifications.changed', invalidate)
    socket.connection.bind('state_change', ({ current }) => {
      if (current !== 'connected') setStatus('offline')
    })

    return () => {
      subscribed.unbind_all()
      socket.unsubscribe(channel)
      socket.disconnect()
    }
  }, [channel, invalidate, key, token, url])

  return key && url && channel ? status : 'offline'
}

export function supportsPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function applicationKey(value) {
  const encoded = value.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), (char) => char.charCodeAt(0))
}

export async function currentPushSubscription() {
  if (!supportsPush()) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return registration ? registration.pushManager.getSubscription() : null
}

async function endpointHash(endpoint) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('')
}

export async function registerPush(publicKey, token) {
  if (await Notification.requestPermission() !== 'granted') {
    throw new Error('L’autorisation de notification est désactivée pour ce site.')
  }
  await navigator.serviceWorker.register('/supportdesk-push.js', { scope: '/' })
  const registration = await navigator.serviceWorker.ready
  const options = { userVisibleOnly: true, applicationServerKey: applicationKey(publicKey) }
  let subscription = await registration.pushManager.getSubscription()
  const existingKey = subscription?.options.applicationServerKey
  if (existingKey && String(new Uint8Array(existingKey)) !== String(options.applicationServerKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  if (!subscription) subscription = await registration.pushManager.subscribe(options)
  try {
    await api.post('/notifications/push', subscription.toJSON(), authorization(token))
  } catch (error) {
    if (error.response?.status !== 409) throw error
    await subscription.unsubscribe()
    subscription = await registration.pushManager.subscribe(options)
    await api.post('/notifications/push', subscription.toJSON(), authorization(token))
  }
  return subscription
}

export async function unregisterPush(token) {
  const subscription = await currentPushSubscription()
  if (!subscription) return
  const hash = await endpointHash(subscription.endpoint)
  try {
    await api.delete('/notifications/push/' + hash, { ...authorization(token), timeout: 3000 })
  } finally {
    await subscription.unsubscribe()
  }
}

export async function isPushEnabled(token) {
  const subscription = await currentPushSubscription()
  if (!subscription) return false
  const hash = await endpointHash(subscription.endpoint)
  const { data } = await api.get('/notifications/push/' + hash, authorization(token))
  return data.active
}
