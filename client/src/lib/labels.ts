import type { RJSFSchema, UiSchema } from '@rjsf/utils'

/**
 * Field names from APIs (OrganizationName, purchase_order, size_010) shown as words people read; dataAreaId stays as it is.
 * Only what is shown changes: the data sent keeps the field names.
 */

const ACRONYMS = new Set(['ID', 'PO', 'SO', 'GST', 'GSTIN', 'HSN', 'SAC', 'UOM', 'MRP', 'SKU', 'EAN', 'URL', 'ASN', 'GRN', 'IRN', 'VAT', 'PAN', 'IFSC', 'UTC', 'API', 'TDS', 'IGST', 'CGST', 'SGST', 'ERP', 'EDI', 'QR'])

export function humanize(name: string): string {
  if (!name || /\s/.test(name)) return name
  if (name === 'dataAreaId') return name // D365 users know it by this name
  const words = name
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .trim()
    .split(/\s+/)
  return words
    .map((w, i) => {
      const up = w.toUpperCase()
      if (ACRONYMS.has(up)) return up
      if (/^[A-Z]{2,}$/.test(w) && w.length <= 4) return w
      const lower = w.toLowerCase()
      return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower
    })
    .join(' ')
}

/** a copy of the schema where every field without a title gets one from its name */
export function withTitles(schema: RJSFSchema): RJSFSchema {
  const walk = (s: unknown): unknown => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return s
    const o = { ...(s as Record<string, unknown>) }
    if (o.properties && typeof o.properties === 'object') {
      o.properties = Object.fromEntries(
        Object.entries(o.properties as Record<string, unknown>).map(([k, v]) => {
          const w = walk(v) as Record<string, unknown>
          return [k, w && typeof w === 'object' && !w.title ? { ...w, title: humanize(k) } : w]
        }),
      )
    }
    if (o.items) o.items = Array.isArray(o.items) ? o.items.map(walk) : walk(o.items)
    return o
  }
  return walk(schema) as RJSFSchema
}

/* ---------------- the order of columns in a list of lines ---------------- */

const RANKS: [RegExp, number][] = [
  [/(^|_)(line|ln)_?(no|num|number|nbr)$|^LineNumber$/i, 0],
  [/^dataAreaId$|(^|_)company$/i, 1],
  [/(order|po|so|invoice|grn|asn|document|doc|transfer|receipt|shipment|journal|voucher)(_?(no|num|number|id|nbr))?$/i, 2],
  [/customer|vendor|supplier|account|party/i, 3],
  [/item|article|product|sku|ean|barcode|style|material/i, 4],
  [/(name|desc|description)$/i, 5],
  [/qty|quantity|uom|unit/i, 6],
  [/(price|amount|rate|mrp|value|cost|total|tax|discount)$/i, 7],
  [/site|warehouse|location|store|plant|branch/i, 8],
  [/date|time/i, 9],
]
const REST = 10
const SERIES = 11

/** Columns people look for first (document, line, item, quantity, price…), then the rest, then series such as size_010…size_999 */
export function lineOrder(keys: string[]): string[] {
  const stem = (k: string) => k.replace(/[_-]?\d+$/, '')
  const counts = new Map<string, number>()
  for (const k of keys) if (/\d$/.test(k)) counts.set(stem(k), (counts.get(stem(k)) ?? 0) + 1)
  const rank = (k: string) => {
    if (/\d$/.test(k) && (counts.get(stem(k)) ?? 0) >= 3) return SERIES
    if (/date|time|type|status/i.test(k) && RANKS[2][0].test(k) && !/(no|num|number|id|nbr)$/i.test(k)) {
      return /date|time/i.test(k) ? 9 : REST
    }
    for (const [re, r] of RANKS) if (re.test(k)) return r
    return REST
  }
  return keys.map((k, i) => ({ k, i, r: rank(k) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.k)
}

/** ui:order for the lines of every list in the form, unless the form already sets one */
export function withLineOrder(schema: RJSFSchema, uiSchema: UiSchema = {}): UiSchema {
  const walk = (s: unknown, ui: Record<string, unknown>): Record<string, unknown> => {
    if (!s || typeof s !== 'object') return ui
    const sch = s as RJSFSchema
    const out = { ...ui }
    if (sch.properties) {
      for (const [k, v] of Object.entries(sch.properties)) {
        const child = walk(v, (ui[k] as Record<string, unknown>) ?? {})
        if (Object.keys(child).length) out[k] = child
      }
    }
    const items = sch.items && !Array.isArray(sch.items) ? (sch.items as RJSFSchema) : undefined
    if (sch.type === 'array' && items?.properties) {
      const itemUi = walk(items, (ui.items as Record<string, unknown>) ?? {})
      if (!itemUi['ui:order']) itemUi['ui:order'] = lineOrder(Object.keys(items.properties))
      out.items = itemUi
    }
    return out
  }
  return walk(schema, uiSchema as Record<string, unknown>) as UiSchema
}
