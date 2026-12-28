import { useState } from 'react'
import { RefreshCw } from 'lucide-react'

const appVersion = import.meta.env.VITE_APP_VERSION as string

export default function AppUpdater() {
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState('')

  async function checkForUpdate() {
    if (!('serviceWorker' in navigator)) {
      setStatus('Este navegador no admite actualizaciones PWA.')
      return
    }

    setChecking(true)
    setStatus('Buscando una versión nueva…')

    try {
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration) {
        setStatus('No se encontró el instalador de la app. Abre FIT DUO desde Safari y vuelve a intentarlo.')
        setChecking(false)
        return
      }

      const activeBefore = registration.active
      await registration.update()

      const waiting = registration.waiting
      if (waiting) {
        const controllerChange = new Promise<void>(resolve => {
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
        })
        waiting.postMessage({ type: 'SKIP_WAITING' })
        await Promise.race([controllerChange, new Promise<void>(resolve => window.setTimeout(resolve, 8000))])
        window.location.reload()
        return
      }

      const installing = registration.installing
      if (installing) {
        const activated = await new Promise<boolean>(resolve => {
          const finish = () => {
            if (installing.state === 'activated') resolve(true)
            else if (installing.state === 'redundant') resolve(false)
          }
          installing.addEventListener('statechange', finish)
          finish()
          window.setTimeout(() => resolve(false), 10000)
        })

        if (activated || registration.active !== activeBefore) {
          setStatus('Actualización instalada. Recargando…')
          window.location.reload()
          return
        }
      }

      if (registration.active !== activeBefore) {
        setStatus('Actualización instalada. Recargando…')
        window.location.reload()
        return
      }

      const waitingAfterInstall = registration.waiting as ServiceWorker | null
      if (waitingAfterInstall) {
        waitingAfterInstall.postMessage({ type: 'SKIP_WAITING' })
        window.location.reload()
        return
      }

      setStatus('Ya tienes la versión más reciente.')
    } catch {
      setStatus('No se pudo comprobar la actualización. Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      setChecking(false)
    }
  }

  return <section className="card app-version-row">
    <div>
      <h2>Aplicación</h2>
      <p>Versión <strong>{appVersion}</strong></p>
      {status && <p className="app-update-status" role="status">{status}</p>}
    </div>
    <button className="secondary-button" disabled={checking} onClick={() => void checkForUpdate()}>
      <RefreshCw size={17}/>{checking ? 'Comprobando…' : 'Buscar actualización'}
    </button>
  </section>
}
