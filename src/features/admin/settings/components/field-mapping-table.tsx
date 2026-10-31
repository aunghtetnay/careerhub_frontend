import { ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { StatusBadge } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import { fieldMappings } from '../data/connectors'

/**
 * Read-only for now. Editing a target field needs the connector's real schema
 * to populate the options, so the edit flow waits for the API.
 */
export function FieldMappingTable() {
  const unmappedRequired = fieldMappings.filter(
    (mapping) => mapping.required && !mapping.target,
  ).length

  return (
    <SectionCard
      className="h-full"
      title="Field mapping"
      description={
        unmappedRequired > 0
          ? `${unmappedRequired} required field${unmappedRequired === 1 ? '' : 's'} still unmapped — those hires will fail to push.`
          : 'Every required field is mapped.'
      }
      contentClassName="p-0"
      action={
        <Button variant="outline" size="sm" className="text-[13px]">
          Edit mapping
        </Button>
      }
    >
      <Table>
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className="px-4">Career Hub</TableHead>
            <TableHead className="px-3">HRIS employee record</TableHead>
            <TableHead className="px-3">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fieldMappings.map((mapping) => (
            <TableRow key={mapping.source}>
              <TableCell className="px-4 font-mono text-[12px]">
                {mapping.source}
                {mapping.required && (
                  <span className="pl-1.5 text-[11px] font-sans text-muted-foreground">
                    required
                  </span>
                )}
              </TableCell>
              <TableCell className="px-3">
                <span className="flex items-center gap-2">
                  <ArrowRight
                    aria-hidden
                    className="size-3.5 shrink-0 text-muted-foreground/60"
                  />
                  {mapping.target ? (
                    <span className="font-mono text-[12px]">
                      {mapping.target}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not mapped</span>
                  )}
                </span>
              </TableCell>
              <TableCell className="px-3">
                {mapping.target ? (
                  <StatusBadge label="Mapped" tone="success" />
                ) : (
                  <StatusBadge
                    label={mapping.required ? 'Blocking' : 'Skipped'}
                    tone={mapping.required ? 'danger' : 'neutral'}
                  />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </SectionCard>
  )
}
