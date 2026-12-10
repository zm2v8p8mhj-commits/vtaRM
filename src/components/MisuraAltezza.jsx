import { useEffect, useRef, useState } from 'react'
import {
  elevazioneDaGravita,
  calcolaAltezza,
  arrotondaMezzoMetro,
  avvisoMisura,
} from '../lib/altezza'

// Misura altezza: stima speditiva con fotocamera + sensori di movimento.
// Ci si mette a distanza nota dal fusto, si punta il mirino alla base e poi
// alla cima: l'altezza si ricava dai due angoli (vedi lib/altezza.js).
// Il permesso iOS ai sensori va richiesto dal chiamante (gesto).
export default function MisuraAltezza({ onRegistra, onChiudi }) {
  const videoRef = useRef(null)
  const filtroRef = useRef(null) // gravità filtrata (smorza il tremolio della mano)
  const [camera, setCamera] = useState('attesa') // attesa | attiva | assente
  const [sensore, setSensore] = useState('attesa') // attesa | attivo | assente
  const [angolo, setAngolo] = useState(null)
  const [distanza, setDistanza] = useState('')
  const [base, setBase] = useState(null)
  const [cima, setCima] = useState(null)

  // fotocamera posteriore: il centro dell'immagine è l'asse di puntamento
  useEffect(() => {
    let stream = null
    let annullato = false
    const avvia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('fotocamera non disponibile')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (annullato) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          // senza await: se l'avvio del video tarda, lo strumento non resta bloccato
          videoRef.current.play().catch(() => {})
        }
        setCamera('attiva')
      } catch {
        if (!annullato) setCamera('assente')
      }
    }
    avvia()
    return () => {
      annullato = true
      // alla chiusura la fotocamera va spenta, altrimenti resta accesa
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // sensori di movimento: elevazione dell'asse della fotocamera
  useEffect(() => {
    if (typeof DeviceMotionEvent === 'undefined') {
      setSensore('assente')
      return
    }
    const handler = (e) => {
      const a = e.accelerationIncludingGravity
      if (!a || a.x == null) return
      const p = filtroRef.current
      const f = p
        ? { x: p.x + 0.2 * (a.x - p.x), y: p.y + 0.2 * (a.y - p.y), z: p.z + 0.2 * (a.z - p.z) }
        : { x: a.x, y: a.y, z: a.z }
      filtroRef.current = f
      const ang = elevazioneDaGravita(f)
      if (ang == null) return
      setAngolo(ang)
      setSensore('attivo')
    }
    window.addEventListener('devicemotion', handler)
    const t = setTimeout(() => setSensore((s) => (s === 'attesa' ? 'assente' : s)), 1800)
    return () => {
      window.removeEventListener('devicemotion', handler)
      clearTimeout(t)
    }
  }, [])

  const passo = base == null ? 'base' : cima == null ? 'cima' : 'fatto'
  const distanzaOk = Number(distanza) > 0
  const pronto = camera === 'attiva' && sensore === 'attivo' && angolo != null
  const altezza = calcolaAltezza(distanza, base, cima)
  const stima = altezza == null ? null : arrotondaMezzoMetro(altezza)
  const avviso = avvisoMisura(base, cima)

  const ripeti = () => {
    setBase(null)
    setCima(null)
  }

  const istruzione =
    camera === 'assente'
      ? null
      : passo === 'base'
        ? 'Punta il mirino alla BASE del fusto'
        : passo === 'cima'
          ? 'Ora punta il mirino alla CIMA'
          : 'Misura completata'

  return (
    <div className="fixed inset-0 z-[3000] flex flex-col bg-black">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${camera === 'assente' ? 'hidden' : ''}`}
        />

        {/* mirino al centro dell'inquadratura */}
        {camera === 'attiva' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="absolute h-px w-full bg-white/50" />
            <div className="absolute h-16 w-px bg-white/50" />
            <div className="h-10 w-10 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" />
            <div className="absolute h-1.5 w-1.5 rounded-full bg-red-500" />
          </div>
        )}

        <div className="safe-top absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent">
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <h3 className="font-bold">📏 Misura altezza</h3>
            <button
              className="rounded-full bg-white/20 px-3 py-1 text-sm font-semibold active:scale-95"
              onClick={onChiudi}
            >
              Chiudi
            </button>
          </div>
        </div>

        {camera === 'assente' && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <p className="text-center text-sm text-amber-200">
              Fotocamera non disponibile su questo dispositivo (o permesso negato).
              Chiudi e inserisci l'altezza a mano.
            </p>
          </div>
        )}

        {istruzione && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <span className="rounded-full bg-black/65 px-4 py-1.5 text-sm font-semibold text-white">
              {istruzione}
            </span>
          </div>
        )}
      </div>

      <div className="safe-bottom bg-white">
        <div className="space-y-3 p-4">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <label className="mb-1 block text-sm font-medium">Distanza dal fusto (m) *</label>
              <input
                type="number"
                step="0.5"
                min="0"
                inputMode="decimal"
                className="field"
                value={distanza}
                onChange={(e) => setDistanza(e.target.value)}
                placeholder="orizzontale, es. 12"
              />
            </div>
            <div className="w-24 shrink-0 text-center">
              <div className="text-3xl font-black tabular-nums text-slate-700">
                {sensore === 'attivo' && angolo != null ? `${Math.abs(angolo).toFixed(0)}°` : '—'}
              </div>
              <div className="text-[11px] text-slate-500">inclinazione</div>
            </div>
          </div>

          {sensore === 'assente' && (
            <p className="text-sm text-amber-700">
              Sensore di movimento non disponibile su questo dispositivo (o permesso negato).
              Inserisci l'altezza a mano.
            </p>
          )}

          {passo === 'fatto' ? (
            <>
              {stima != null && (
                <div className="rounded-lg bg-green-50 px-3 py-2 text-center">
                  <div className="text-3xl font-black tabular-nums text-green-800">
                    ≈ {String(stima).replace('.', ',')} m
                  </div>
                  <div className="text-xs text-slate-500">
                    base {Math.abs(base).toFixed(0)}° · cima {Math.abs(cima).toFixed(0)}° · distanza {String(distanza).replace('.', ',')} m
                  </div>
                </div>
              )}
              {avviso && <p className="text-xs font-semibold text-orange-600">⚠️ {avviso}</p>}
              <div className="flex gap-2">
                <button
                  className="btn-primary flex-1"
                  disabled={stima == null || !(stima > 0)}
                  onClick={() => onRegistra(stima)}
                >
                  {stima != null && stima > 0 ? `Usa ${String(stima).replace('.', ',')} m` : 'Usa'}
                </button>
                <button className="btn-secondary" onClick={ripeti}>Ripeti</button>
              </div>
            </>
          ) : (
            <button
              className="btn-primary w-full"
              disabled={!pronto || !distanzaOk}
              onClick={() => (passo === 'base' ? setBase(angolo) : setCima(angolo))}
            >
              {passo === 'base' ? '1 · Fissa la base' : '2 · Fissa la cima'}
            </button>
          )}

          <p className="text-[11px] leading-snug text-slate-500">
            Stima speditiva: mettiti a una distanza simile all'altezza dell'albero e tieni il
            telefono fermo mentre fissi. Verificala su un'altezza nota prima di usarla in relazione.
          </p>
        </div>
      </div>
    </div>
  )
}
