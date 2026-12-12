import { registerTotal, sum } from './model.ts'
import type { ShopState } from './shop-types.ts'

// Completed demo shifts, oldest first. Amounts are integer cents in store order
// (Market City, Bondi Junction, Strand Arcade), followed by net online sales.
const previousShifts = [
  [265000, 184500, 139500, 94300],
  [318000, 207200, 195500, 132600],
  [342600, 265900, 184000, 97000],
  [279400, 161800, 173500, 153500],
  [213200, 142500, 135200, 84600],
  [245000, 186400, 160700, 107400],
  [262100, 198500, 165500, 81900],
  [297000, 221000, 179000, 185500],
  [324000, 228200, 180700, 144000],
  [369800, 256000, 226400, 211800],
  [238500, 179300, 147400, 113600],
  [212600, 158200, 121500, 137400],
  [257500, 182000, 148500, 102300],
  [284500, 202300, 152400, 125000],
  [307000, 214500, 162500, 162800],
  [325500, 237500, 201900, 123400],
  [352500, 240800, 206600, 193400],
  [240500, 186000, 163500, 128000],
  [228500, 172400, 143500, 149500],
  [258400, 174500, 148000, 78900],
  [273400, 192500, 168900, 112000],
  [297500, 212700, 172500, 129000],
  [366400, 254000, 221500, 155400],
  [229500, 149200, 118500, 103800],
  [251400, 193500, 149000, 125500],
  [219600, 173200, 127500, 82000],
  [288500, 227000, 166500, 185400],
  [267500, 191200, 149800, 108500],
  [348500, 233600, 193500, 167500],
]

const sydneyDate = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Sydney',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const label = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function salesReport(state: Pick<ShopState, 'day' | 'registers' | 'web'>, days: number) {
  // Move by calendar dates after resolving the shift's Sydney date. Subtracting
  // 24 hours from the timestamp can repeat or skip dates around daylight saving.
  const parts = Object.fromEntries(
    sydneyDate.formatToParts(state.day).map(({ type, value }) => [type, value]),
  )
  const end = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))
  const shifts = previousShifts.slice(previousShifts.length + 1 - days)
  shifts.push([...state.registers.map(registerTotal), state.web])
  const rows = shifts.map((shift, i) => {
    const date = new Date(end - (shifts.length - 1 - i) * 86400000)
    const stores = shift.slice(0, -1)
    const online = shift[shift.length - 1]
    const retail = sum(stores)
    return {
      date: date.toISOString().slice(0, 10),
      day: label.format(date),
      stores,
      retail,
      online,
      total: retail + online,
    }
  })
  const retail = sum(rows.map((row) => row.retail))
  const online = sum(rows.map((row) => row.online))
  return {
    rows,
    retail,
    online,
    total: retail + online,
    average: Math.round((retail + online) / rows.length),
  }
}
