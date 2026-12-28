import { useState } from 'react'
import { Pause, Play, ShieldCheck, Trash2 } from 'lucide-react'
import AppUpdater from './AppUpdater'

const DELETE_WORD = 'ELIMINAR'

type AccountSettingsProps = {
  enabled: boolean
  onPause: () => Promise<void>
  onDelete: () => Promise<void>
}

export function AccountSettings({ enabled, onPause, onDelete }: AccountSettingsProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pause() {
    if (!window.confirm('La cuenta se pausara y tus datos quedaran bloqueados, pero no se borraran. Podras reanudarla despues.')) return
    setBusy(true)
    setError('')
    try {
      await onPause()
    } catch {
      setError('No se pudo pausar la cuenta. Intentalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteAccount() {
    if (confirmation !== DELETE_WORD) return
    setBusy(true)
    setError('')
    try {
      await onDelete()
    } catch {
      setError('No se pudo eliminar la cuenta. Tus datos no se han borrado; intentalo de nuevo.')
      setBusy(false)
    }
  }

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Preferencias</span><h1>Configuracion</h1></div></div>
    <AppUpdater />
    <section className="card account-setting-row">
      <div><h2><ShieldCheck size={19}/> Cuenta</h2><p>{enabled?'Pausa temporalmente el acceso sin borrar perfiles ni entrenamientos.':'Conecta y autentica una cuenta para gestionar su estado.'}</p></div>
      <button className="secondary-button" disabled={busy||!enabled} onClick={() => void pause()}><Pause size={17}/>{busy ? 'Procesando...' : 'Pausar cuenta'}</button>
    </section>
    <section className="card account-setting-row account-delete-row">
      <div><h2><Trash2 size={19}/> Zona de eliminacion</h2><p>Elimina tu cuenta y los perfiles, entrenamientos, rutinas y datos asociados.</p></div>
      <button className="danger-button" disabled={busy||!enabled} onClick={() => { setConfirmation(''); setConfirmingDelete(true) }}><Trash2 size={17}/>Eliminar cuenta</button>
    </section>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {confirmingDelete && <div className="confirmation-overlay" role="presentation">
      <section className="onboarding-card deletion-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
        <span className="eyebrow">Accion permanente</span>
        <h2 id="delete-account-title">Eliminar cuenta y todos tus datos</h2>
        <p>Se borraran de forma permanente tus perfiles, entrenamientos, rutinas, registros y pertenencia a grupos. No se puede deshacer.</p>
        <label>Escribe ELIMINAR para confirmar<input autoComplete="off" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="confirmation-actions">
          <button className="secondary-button" disabled={busy} onClick={() => setConfirmingDelete(false)}>Cancelar</button>
          <button className="danger-button" disabled={busy || confirmation !== DELETE_WORD} onClick={() => void deleteAccount()}><Trash2 size={17}/>{busy ? 'Eliminando...' : 'Eliminar definitivamente'}</button>
        </div>
      </section>
    </div>}
  </div>
}

export function PausedAccountScreen({ onResume, onDelete }: { onResume: () => Promise<void>; onDelete: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmation, setConfirmation] = useState('')

  async function resume() {
    setBusy(true)
    setError('')
    try {
      await onResume()
    } catch {
      setError('No se pudo reanudar la cuenta. Intentalo de nuevo.')
      setBusy(false)
    }
  }

  async function deleteAccount() {
    if (confirmation !== DELETE_WORD) return
    setBusy(true)
    setError('')
    try {
      await onDelete()
    } catch {
      setError('No se pudo eliminar la cuenta. Tus datos siguen protegidos.')
      setBusy(false)
    }
  }

  return <div className="onboarding"><section className="onboarding-card paused-account-card">
    <span className="eyebrow">Cuenta pausada</span>
    <h1>Tu cuenta esta protegida</h1>
    <p>Tus datos siguen guardados, pero no estan disponibles mientras la cuenta esta pausada.</p>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <button className="primary-button" disabled={busy} onClick={() => void resume()}><Play size={17}/>{busy ? 'Procesando...' : 'Reanudar cuenta'}</button>
    <button className="text-button" disabled={busy} onClick={() => { setConfirmation(''); setConfirmingDelete(true) }}>Eliminar cuenta y datos</button>
  </section>
  {confirmingDelete && <div className="confirmation-overlay" role="presentation">
    <section className="onboarding-card deletion-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-paused-account-title">
      <span className="eyebrow">Accion permanente</span>
      <h2 id="delete-paused-account-title">Eliminar cuenta y todos tus datos</h2>
      <p>Escribe ELIMINAR para confirmar el borrado permanente.</p>
      <label>Confirmacion<input autoComplete="off" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="confirmation-actions">
        <button className="secondary-button" disabled={busy} onClick={() => setConfirmingDelete(false)}>Cancelar</button>
        <button className="danger-button" disabled={busy || confirmation !== DELETE_WORD} onClick={() => void deleteAccount()}><Trash2 size={17}/>{busy ? 'Eliminando...' : 'Eliminar definitivamente'}</button>
      </div>
    </section>
  </div>}</div>
}
