// Tavola periodica: i 118 elementi con nome italiano e massa atomica (valori standard IUPAC,
// arrotondati; tra parentesi quadre il numero di massa dell'isotopo più stabile).
// Gruppo e periodo si ricavano dal numero atomico.

const RAW = `H Idrogeno 1.008|He Elio 4.0026|Li Litio 6.94|Be Berillio 9.0122|B Boro 10.81|C Carbonio 12.011|N Azoto 14.007|O Ossigeno 15.999|F Fluoro 18.998|Ne Neon 20.180|Na Sodio 22.990|Mg Magnesio 24.305|Al Alluminio 26.982|Si Silicio 28.085|P Fosforo 30.974|S Zolfo 32.06|Cl Cloro 35.45|Ar Argon 39.95|K Potassio 39.098|Ca Calcio 40.078|Sc Scandio 44.956|Ti Titanio 47.867|V Vanadio 50.942|Cr Cromo 51.996|Mn Manganese 54.938|Fe Ferro 55.845|Co Cobalto 58.933|Ni Nichel 58.693|Cu Rame 63.546|Zn Zinco 65.38|Ga Gallio 69.723|Ge Germanio 72.630|As Arsenico 74.922|Se Selenio 78.971|Br Bromo 79.904|Kr Kripton 83.798|Rb Rubidio 85.468|Sr Stronzio 87.62|Y Ittrio 88.906|Zr Zirconio 91.224|Nb Niobio 92.906|Mo Molibdeno 95.95|Tc Tecnezio [98]|Ru Rutenio 101.07|Rh Rodio 102.91|Pd Palladio 106.42|Ag Argento 107.87|Cd Cadmio 112.41|In Indio 114.82|Sn Stagno 118.71|Sb Antimonio 121.76|Te Tellurio 127.60|I Iodio 126.90|Xe Xeno 131.29|Cs Cesio 132.91|Ba Bario 137.33|La Lantanio 138.91|Ce Cerio 140.12|Pr Praseodimio 140.91|Nd Neodimio 144.24|Pm Promezio [145]|Sm Samario 150.36|Eu Europio 151.96|Gd Gadolinio 157.25|Tb Terbio 158.93|Dy Disprosio 162.50|Ho Olmio 164.93|Er Erbio 167.26|Tm Tulio 168.93|Yb Itterbio 173.05|Lu Lutezio 174.97|Hf Afnio 178.49|Ta Tantalio 180.95|W Tungsteno 183.84|Re Renio 186.21|Os Osmio 190.23|Ir Iridio 192.22|Pt Platino 195.08|Au Oro 196.97|Hg Mercurio 200.59|Tl Tallio 204.38|Pb Piombo 207.2|Bi Bismuto 208.98|Po Polonio [209]|At Astato [210]|Rn Radon [222]|Fr Francio [223]|Ra Radio [226]|Ac Attinio [227]|Th Torio 232.04|Pa Protoattinio 231.04|U Uranio 238.03|Np Nettunio [237]|Pu Plutonio [244]|Am Americio [243]|Cm Curio [247]|Bk Berkelio [247]|Cf Californio [251]|Es Einsteinio [252]|Fm Fermio [257]|Md Mendelevio [258]|No Nobelio [259]|Lr Laurenzio [262]|Rf Rutherfordio [267]|Db Dubnio [268]|Sg Seaborgio [269]|Bh Bohrio [270]|Hs Hassio [269]|Mt Meitnerio [278]|Ds Darmstadtio [281]|Rg Roentgenio [282]|Cn Copernicio [285]|Nh Nihonio [286]|Fl Flerovio [289]|Mc Moscovio [290]|Lv Livermorio [293]|Ts Tennesso [294]|Og Oganesson [294]`

export const CATEGORIES = {
  alcalini: { label: 'Metalli alcalini', color: '#ffc9c9' },
  alcalinoterrosi: { label: 'Metalli alcalino-terrosi', color: '#ffd8a8' },
  transizione: { label: 'Metalli di transizione', color: '#ffec99' },
  altrimetalli: { label: 'Altri metalli', color: '#d0ebff' },
  semimetalli: { label: 'Semimetalli', color: '#c3fae8' },
  nonmetalli: { label: 'Non metalli', color: '#d3f9d8' },
  alogeni: { label: 'Alogeni', color: '#b2f2bb' },
  gasnobili: { label: 'Gas nobili', color: '#e5dbff' },
  lantanidi: { label: 'Lantanidi', color: '#fcc2d7' },
  attinidi: { label: 'Attinidi', color: '#eebefa' },
}

const SETS = {
  alcalini: [3, 11, 19, 37, 55, 87],
  alcalinoterrosi: [4, 12, 20, 38, 56, 88],
  altrimetalli: [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116],
  semimetalli: [5, 14, 32, 33, 51, 52],
  nonmetalli: [1, 6, 7, 8, 15, 16, 34],
  alogeni: [9, 17, 35, 53, 85, 117],
  gasnobili: [2, 10, 18, 36, 54, 86, 118],
}

function categoryOf(z) {
  if (z >= 57 && z <= 71) return 'lantanidi'
  if (z >= 89 && z <= 103) return 'attinidi'
  for (const [k, list] of Object.entries(SETS)) if (list.includes(z)) return k
  return 'transizione'
}

/** Posizione nella tavola: riga (1–7; 8 e 9 per lantanidi e attinidi) e colonna (gruppo 1–18). */
function placeOf(z) {
  const ends = [2, 10, 18, 36, 54, 86, 118]
  const period = ends.findIndex((e) => z <= e) + 1
  if (z >= 57 && z <= 71) return { period: 6, group: 3, row: 8, col: z - 57 + 3 }
  if (z >= 89 && z <= 103) return { period: 7, group: 3, row: 9, col: z - 89 + 3 }
  let group
  if (period === 1) group = z === 1 ? 1 : 18
  else if (period <= 3) {
    const i = z - (period === 2 ? 3 : 11)
    group = i < 2 ? i + 1 : i + 11
  } else if (period <= 5) group = z - (period === 4 ? 18 : 36)
  else {
    const i = z - (period === 6 ? 54 : 86)
    group = i <= 2 ? i : z - (period === 6 ? 68 : 100)
  }
  return { period, group, row: period, col: group }
}

export const ELEMENTS = RAW.split('|').map((s, i) => {
  const [sym, name, m] = s.split(' ')
  const z = i + 1
  return { z, sym, name, mass: parseFloat(m.replace(/[[\]]/g, '')), massText: m.replace('.', ','), cat: categoryOf(z), ...placeOf(z) }
})

export const BY_SYMBOL = Object.fromEntries(ELEMENTS.map((e) => [e.sym, e]))
