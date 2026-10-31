/**
 * A handful of backend enums can't use their FE literal as the actual Prisma
 * enum identifier (spaces/hyphens aren't valid identifiers — `StaffRole`,
 * `WorkMode`, `EmploymentType`), so the API's wire format is a SCREAMING_SNAKE
 * string that needs translating at the boundary. One small bidirectional
 * mapper for all of them, rather than three ad-hoc lookup objects.
 */
export function createEnumMap<Wire extends string, Fe extends string>(pairs: [Wire, Fe][]) {
  const toFeMap = new Map<Wire, Fe>(pairs)
  const toWireMap = new Map<Fe, Wire>(pairs.map(([wire, fe]) => [fe, wire]))

  return {
    toFe(wire: Wire): Fe {
      const fe = toFeMap.get(wire)
      if (fe === undefined) throw new Error(`No FE mapping for wire value "${wire}".`)
      return fe
    },
    toWire(fe: Fe): Wire {
      const wire = toWireMap.get(fe)
      if (wire === undefined) throw new Error(`No wire mapping for FE value "${fe}".`)
      return wire
    },
  }
}
