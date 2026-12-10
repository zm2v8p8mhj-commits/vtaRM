// ----------------------------------------------------------------------------
// Stima speditiva dell'altezza dell'albero (metodo trigonometrico, come un
// ipsometro): nota la distanza orizzontale dal fusto, si punta la fotocamera
// prima alla base e poi alla cima; l'altezza è
//     H = distanza × |tan(angolo cima) − tan(angolo base)|
// Non richiede l'altezza dell'occhio e vale anche su terreno in pendenza,
// purché la distanza inserita sia quella ORIZZONTALE.
// ----------------------------------------------------------------------------

const RAD = Math.PI / 180

// oltre questo angolo la tangente amplifica troppo l'errore del sensore
export const ANGOLO_MAX = 80
// sopra questa soglia 1° di errore pesa già molto: conviene allontanarsi
export const ANGOLO_RIPIDO = 55

// Elevazione (gradi) dell'asse della fotocamera posteriore rispetto
// all'orizzonte, dal vettore di gravità dei sensori
// (accelerationIncludingGravity). Il SEGNO dipende dal sistema operativo
// (convenzioni opposte): non va letto come "su/giù", conta solo la differenza
// fra due puntamenti, che è la stessa con entrambe le convenzioni.
export function elevazioneDaGravita(a) {
  if (!a || a.x == null || a.y == null || a.z == null) return null
  const g = Math.hypot(a.x, a.y, a.z)
  if (!g) return null
  return Math.asin(Math.max(-1, Math.min(1, a.z / g))) / RAD
}

// Altezza in metri (non arrotondata) oppure null se i dati non bastano.
export function calcolaAltezza(distanza, angBase, angCima) {
  const d = Number(distanza)
  if (!(d > 0) || angBase == null || angCima == null) return null
  if (Math.abs(angBase) > ANGOLO_MAX || Math.abs(angCima) > ANGOLO_MAX) return null
  return d * Math.abs(Math.tan(angCima * RAD) - Math.tan(angBase * RAD))
}

// il campo "Altezza (m)" lavora a passi di 0,5 m: la stima non è più fine di così
export function arrotondaMezzoMetro(h) {
  return Math.round(h * 2) / 2
}

// Avviso sulla qualità della misura (stringa) oppure null se è accettabile.
export function avvisoMisura(angBase, angCima) {
  if (angBase == null || angCima == null) return null
  if (Math.abs(angBase) > ANGOLO_MAX || Math.abs(angCima) > ANGOLO_MAX) {
    return 'Angolo troppo ripido per una stima: allontanati dal fusto e ripeti.'
  }
  if (Math.abs(angCima - angBase) < 2) {
    return 'I due puntamenti quasi coincidono: ripeti puntando prima la base e poi la cima.'
  }
  if (Math.max(Math.abs(angBase), Math.abs(angCima)) > ANGOLO_RIPIDO) {
    return 'Angolo ripido: la stima è poco precisa. Allontanati a una distanza simile all\'altezza dell\'albero e ripeti.'
  }
  return null
}
