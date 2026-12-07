import { useEffect, useState } from 'react'
import { fetchPrivateAsset } from './api'

export default function RequestPhoto({ url, alt }) {
  const [asset, setAsset] = useState({ url: '', source: '', error: '' })
  const isPrivateAsset = url.startsWith('/api/uploads/')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!isPrivateAsset) return undefined

    fetchPrivateAsset(url)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (active) setAsset({ url, source: objectUrl, error: '' })
        else URL.revokeObjectURL(objectUrl)
      })
      .catch((assetError) => {
        if (active) setAsset({ url, source: '', error: assetError.message })
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, isPrivateAsset])

  const source = isPrivateAsset ? asset.url === url ? asset.source : '' : url
  const error = isPrivateAsset && asset.url === url ? asset.error : ''
  if (error) return <span className="request-photo-error" role="status">Photo unavailable</span>
  if (!source) return <span className="request-photo-loading" role="status">Loading photo…</span>
  return <img className="request-photo-image" src={source} alt={alt} loading="lazy" />
}
