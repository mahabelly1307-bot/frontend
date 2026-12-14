import { useCallback, useEffect, useState } from 'react'
import api, { authorization } from './api'

export async function loadApiData(url, config, allPages = false) {
  const { data } = await api.get(url, config)
  if (!allPages) return data

  const items = [...data.data]
  for (let page = 2; page <= data.meta.last_page; page += 1) {
    const response = await api.get(url, { ...config, params: { page } })
    items.push(...response.data.data)
  }
  return { ...data, data: items }
}

export function useSection(url, token, onExpired, missing = false, interval = null, refreshSignal = 0, allPages = false) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    loadApiData(url, { ...(token ? authorization(token) : {}), signal: controller.signal }, allPages).then((data) => {
      if (!controller.signal.aborted) setResult({ url, data })
    }).catch((error) => {
      if (controller.signal.aborted) return
      if (error.response?.status === 401) onExpired()
      else if (missing && error.response?.status === 404) setResult({ url, data: { data: null } })
      else setResult({ url, error: 'Le chargement a échoué.' })
    })
    return () => controller.abort()
  }, [allPages, missing, onExpired, refreshSignal, revision, token, url])

  useEffect(() => {
    if (!interval || !url) return
    const timer = setInterval(() => setRevision((value) => value + 1), interval)
    return () => clearInterval(timer)
  }, [interval, url])

  return { ...(result?.url === url ? result : {}), reload }
}

export function useAction(token, onExpired) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(config, success) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const response = await api({ ...config, headers: { ...(token ? authorization(token).headers : {}), ...config.headers } })
      success?.(response.data)
    } catch (failure) {
      if (failure.response?.status === 401) onExpired()
      else {
        const response = failure.response?.data
        setError(Object.values(response?.errors || {}).flat()[0] || response?.message || 'L’action a échoué. Réessayez.')
      }
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
