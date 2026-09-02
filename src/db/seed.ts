import { db } from './db'
import { freshProgress } from './progress'

const SAMPLE_CARDS: Array<[string, string]> = [
  ['Thermocline', 'The layer of ocean water where temperature drops rapidly with depth, separating warm surface water from cold deep water.'],
  ['Halocline', 'A layer of water in which salinity changes sharply with depth.'],
  ['Pycnocline', 'The layer where water density increases rapidly with depth, usually caused by the thermocline and halocline together.'],
  ['Upwelling', 'The rise of cold, nutrient-rich deep water toward the surface, often driven by wind pushing surface water away from a coast.'],
  ['Downwelling', 'The sinking of surface water toward the deep ocean, typically where surface currents converge.'],
  ['Coriolis effect', 'The apparent deflection of moving objects (including currents and winds) caused by Earth\'s rotation: right in the Northern Hemisphere, left in the Southern.'],
  ['Ekman transport', 'Net movement of the surface layer at roughly 90° to the wind direction, resulting from the Coriolis effect acting on wind-driven flow.'],
  ['Gyre', 'A large system of circular ocean currents formed by wind patterns and the Coriolis effect, such as the North Atlantic Gyre.'],
  ['Thermohaline circulation', 'The global deep-ocean "conveyor belt" driven by differences in water density from temperature and salinity.'],
  ['Salinity', 'The total amount of dissolved salts in seawater, averaging about 35 parts per thousand.'],
  ['Continental shelf', 'The shallow, gently sloping submerged edge of a continent extending from the shoreline to the shelf break.'],
  ['Abyssal plain', 'The flat, deep ocean floor at depths of roughly 3,000–6,000 m, among the flattest places on Earth.'],
  ['Mid-ocean ridge', 'An underwater mountain range formed by plate tectonics where new oceanic crust is created at divergent boundaries.'],
  ['Photic zone', 'The upper layer of the ocean that receives enough sunlight for photosynthesis, usually the top 200 m.'],
  ['Estuary', 'A partially enclosed coastal body of water where freshwater from rivers mixes with saltwater from the ocean.'],
  ['Spring tide', 'The tide with the greatest range, occurring when the Sun, Moon, and Earth are aligned at new and full moons.'],
  ['Neap tide', 'The tide with the smallest range, occurring when the Sun and Moon are at right angles relative to Earth.'],
  ['El Niño', 'A periodic warming of surface waters in the central and eastern tropical Pacific that weakens trade winds and disrupts global weather.'],
]

/** Populate a brand-new database with one sample subject and deck. */
db.on('populate', async (tx) => {
  const now = Date.now()
  const subjectId = await tx.table('subjects').add({ name: 'Oceanography', createdAt: now })
  const deckId = await tx.table('decks').add({
    subjectId,
    name: 'Ocean Basics',
    description: 'Core vocabulary for an intro oceanography course.',
    createdAt: now,
  })
  await tx.table('cards').bulkAdd(
    SAMPLE_CARDS.map(([front, back], position) => ({
      deckId,
      front,
      back,
      position,
      createdAt: now,
      ...freshProgress(),
    })),
  )
})
