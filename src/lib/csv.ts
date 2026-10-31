/**
 * CSV export. Every "Export" button in /admin was inert — there was no CSV
 * code anywhere in the app.
 *
 * Exports **what is on screen**, filters and all, rather than the whole
 * table. The filters are the question the user just asked; handing back
 * everything would answer a different one.
 */

export type CsvColumn<TRow> = {
  header: string
  value: (row: TRow) => string | number | null | undefined
}

/**
 * Quotes a field when it contains a delimiter, a quote or a newline, and
 * doubles any embedded quotes — the RFC 4180 rules. Without this a job title
 * with a comma silently becomes two columns.
 */
function escapeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (!/[",\r\n]/.test(text)) return text
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv<TRow>(columns: CsvColumn<TRow>[], rows: TRow[]): string {
  const lines = [
    columns.map((column) => escapeCell(column.header)).join(','),
    ...rows.map((row) => columns.map((column) => escapeCell(column.value(row))).join(',')),
  ]
  // CRLF: Excel is the overwhelmingly likely destination and it is the
  // format's own line ending.
  return lines.join('\r\n')
}

/**
 * Triggers a download.
 *
 * **The BOM is not optional here.** Excel on Windows reads a CSV without one
 * as the system codepage, which turns every Burmese name into mojibake — and
 * this product's market is Myanmar. Everything else tolerates a BOM.
 */
export function downloadCsv<TRow>(
  filenameStem: string,
  columns: CsvColumn<TRow>[],
  rows: TRow[],
): void {
  const csv = toCsv(columns, rows)
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  // Date-stamped, because an export is a snapshot and two of them in a
  // downloads folder are otherwise indistinguishable.
  link.download = `${filenameStem}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  // Revoked, or every export leaks its blob for the life of the tab.
  URL.revokeObjectURL(url)
}
