// Test rapido della stima dell'altezza: node scripts/test_altezza.mjs
import assert from 'node:assert/strict'
import {
  elevazioneDaGravita,
  calcolaAltezza,
  arrotondaMezzoMetro,
  avvisoMisura,
} from '../src/lib/altezza.js'

const RAD = Math.PI / 180
const G = 9.81

// gravità letta dal telefono con la fotocamera puntata a `elev` gradi
// sull'orizzonte, ruotato di `rollio` attorno all'asse della fotocamera;
// segno = +1 o -1 per le due convenzioni dei sistemi operativi
function gravita(elev, segno = 1, rollio = 0) {
  const c = Math.cos(elev * RAD)
  return {
    x: segno * G * c * Math.sin(rollio * RAD),
    y: segno * G * -c * Math.cos(rollio * RAD),
    z: segno * G * Math.sin(elev * RAD),
  }
}

const vicino = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`)

// albero di 12 m visto da 10 m con il telefono a 1,6 m da terra
const D = 10
const base = -Math.atan(1.6 / D) / RAD
const cima = Math.atan((12 - 1.6) / D) / RAD

for (const segno of [1, -1]) {
  for (const rollio of [0, 8, -15]) {
    const aBase = elevazioneDaGravita(gravita(base, segno, rollio))
    const aCima = elevazioneDaGravita(gravita(cima, segno, rollio))
    vicino(Math.abs(aBase), Math.abs(base))
    vicino(Math.abs(aCima), Math.abs(cima))
    // stesso risultato con entrambe le convenzioni di segno e con il telefono storto
    vicino(calcolaAltezza(D, aBase, aCima), 12)
  }
}

// terreno in pendenza: base sopra l'orizzonte (albero a monte), H = 8 m
vicino(calcolaAltezza(20, Math.atan(2 / 20) / RAD, Math.atan(10 / 20) / RAD), 8)

// dati insufficienti o fuori scala
assert.equal(calcolaAltezza('', -5, 40), null)
assert.equal(calcolaAltezza(0, -5, 40), null)
assert.equal(calcolaAltezza(10, null, 40), null)
assert.equal(calcolaAltezza(10, -5, 85), null)
assert.equal(elevazioneDaGravita(null), null)
assert.equal(elevazioneDaGravita({ x: 0, y: 0, z: 0 }), null)

// accetta la distanza come stringa (valore del campo)
vicino(calcolaAltezza('10', base, cima), 12)

// arrotondamento al passo del campo
assert.equal(arrotondaMezzoMetro(12.24), 12)
assert.equal(arrotondaMezzoMetro(12.26), 12.5)

// avvisi
assert.equal(avvisoMisura(-9, 46), null)
assert.match(avvisoMisura(-9, 62), /ripido/)
assert.match(avvisoMisura(10, 11), /coincidono/)
assert.match(avvisoMisura(-9, 85), /troppo ripido/)

console.log('altezza: tutti i test passati')
