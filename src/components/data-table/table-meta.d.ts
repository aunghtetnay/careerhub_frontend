import '@tanstack/react-table'

/**
 * Extra per-column metadata shared by every Career Hub grid.
 * Set it on a column def as `meta: { label: 'Hiring manager', width: 180 }`.
 */
declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TFeatures, TData, TValue> {
    /** Human label for the column-visibility menu; falls back to the column id. */
    label?: string
    /** Fixed column width applied to the header cell. */
    width?: number | string
  }
}
