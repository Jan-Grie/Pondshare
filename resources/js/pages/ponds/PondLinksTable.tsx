"use client"

import * as React from "react"
import { format } from "date-fns"
import { router, usePage } from "@inertiajs/react"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

import {
  ArrowUpDown,
  Download,
  LinkIcon,
  Pencil,
  Plus,
  ShieldIcon,
  ShieldOff,
  Trash2Icon,
  TriangleAlertIcon,
  Upload,
} from "lucide-react"

import LinkDialog from "@/pages/ponds/LinkDialog"

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface PondLink {
  id: number
  name: string
  created_at: string
  expires_at: string | null
  has_password: boolean
  can_download: boolean
  can_upload: boolean
  downloads: number
  uploads: number
  full_url: string
  recipients?: {
    id?: number
    email: string
    name?: string | null
    sent_at?: string | null
    last_opened_at?: string | null
    open_count?: number
    revoked?: boolean
  }[]
}

interface Props {
  pondId: number
  canWrite?: boolean
  forcePasswordForLinks: boolean
  forceExpirationDate: boolean
  minLengthPassword: number
  maxLinkDuration: number
}

const successToast = {
  "--normal-bg": "light-dark(var(--color-green-600), var(--color-green-400))",
  "--normal-text": "var(--color-white)",
  "--normal-border": "light-dark(var(--color-green-600), var(--color-green-400))",
} as React.CSSProperties

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export default function PondLinksTable({
  pondId,
  canWrite = true,
  forcePasswordForLinks,
  forceExpirationDate,
  minLengthPassword,
  maxLinkDuration,
}: Props) {
  const { t } = useTranslation()
  const page = usePage()
  const links = (page.props.links as { items: PondLink[] })?.items ?? []

  const [sorting, setSorting] = React.useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = React.useState("")

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setGlobalFilter(params.get("link") ?? params.get("share_link") ?? params.get("q") ?? "")
  }, [])

  const deleteLink = (id: number) => {
    router.delete(`/ponds/${pondId}/links/${id}`, {
      preserveScroll: true,
      onSuccess: () => {
        toast.success(t("ponds:details.links.deleted"), { style: successToast })
        router.reload({ only: ["links"] })
      },
      onError: () => toast.error(t("ponds:details.links.delete_failed")),
    })
  }

  const sortableHeader = (labelKey: string) =>
    ({ column }: any) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
        {t(labelKey)}
        <ArrowUpDown className="ml-1 h-4 w-4" />
      </Button>
    )

  const columns: ColumnDef<PondLink>[] = [
    {
      accessorKey: "name",
      header: sortableHeader("ponds:details.links.table.name"),
      cell: ({ getValue }) => getValue(),
    },

    {
      id: "capabilities",
      header: t("ponds:details.links.table.capabilities"),
      cell: ({ row }) => {
        const link = row.original
        return (
          <div className="flex flex-wrap gap-1">
            {link.can_download && (
              <Badge variant="outline" className="gap-1 font-normal">
                <Download className="h-3 w-3" />
                {t("ponds:details.links.cap_download_short")}
              </Badge>
            )}
            {link.can_upload && (
              <Badge variant="outline" className="gap-1 font-normal">
                <Upload className="h-3 w-3" />
                {t("ponds:details.links.cap_upload_short")}
              </Badge>
            )}
          </div>
        )
      },
    },

    {
      accessorKey: "created_at",
      header: sortableHeader("ponds:details.links.table.created_at"),
      cell: ({ getValue }) => format(new Date(getValue() as string), "dd.MM.yyyy"),
    },

    {
      accessorKey: "expires_at",
      header: sortableHeader("ponds:details.links.table.expires_at"),
      cell: ({ getValue }) => {
        const v = getValue() as string | null
        return v ? format(new Date(v), "dd.MM.yyyy") : "-"
      },
    },

    {
      accessorKey: "has_password",
      header: sortableHeader("ponds:details.links.table.password"),
      cell: ({ getValue }) =>
        getValue() ? (
          <Badge className="border-none bg-green-600/10 text-green-600 dark:bg-green-400/10 dark:text-green-400">
            <ShieldIcon className="h-4 w-4 text-green-600" />
            {t("common:states.active")}
          </Badge>
        ) : (
          <Badge className="border-none bg-destructive/20 text-destructive">
            <ShieldOff className="h-4 w-4 text-destructive" />
            {t("common:states.inactive")}
          </Badge>
        ),
    },

    {
      id: "recipients",
      header: t("ponds:details.recipients.column"),
      cell: ({ row }) => {
        const active = (row.original.recipients ?? []).filter((r) => !r.revoked)
        if (active.length === 0) {
          return <span className="text-sm text-muted-foreground">–</span>
        }
        const opened = active.filter((r) => r.last_opened_at).length
        return (
          <span className="text-sm text-muted-foreground" title={active.map((r) => r.email).join(", ")}>
            {t("ponds:details.recipients.summary", { total: active.length, opened })}
          </span>
        )
      },
    },

    {
      id: "usage",
      header: t("ponds:details.links.table.usage"),
      cell: ({ row }) => {
        const link = row.original
        return (
          <div className="flex gap-3 text-sm text-muted-foreground">
            {link.can_download && (
              <span className="flex items-center gap-1" title={t("ponds:details.links.cap_download_short")}>
                <Download className="h-3 w-3" />
                {link.downloads}
              </span>
            )}
            {link.can_upload && (
              <span className="flex items-center gap-1" title={t("ponds:details.links.cap_upload_short")}>
                <Upload className="h-3 w-3" />
                {link.uploads}
              </span>
            )}
          </div>
        )
      },
    },

    {
      id: "actions",
      header: t("ponds:details.links.table.actions"),
      cell: ({ row }) => {
        const link = row.original

        return (
          <div className="flex gap-1">
            <Button
              size="icon"
              variant="ghost"
              title={t("ponds:details.links.copy")}
              onClick={() => {
                navigator.clipboard.writeText(link.full_url)
                toast.success(t("ponds:details.links.copied"), { style: successToast })
              }}
            >
              <LinkIcon className="h-4 w-4" />
            </Button>

            {canWrite && (
              <LinkDialog
                pondId={pondId}
                link={link}
                forcePasswordForLinks={forcePasswordForLinks}
                forceExpirationDate={forceExpirationDate}
                minLengthPassword={minLengthPassword}
                maxLinkDuration={maxLinkDuration}
                trigger={
                  <Button size="icon" variant="ghost" title={t("common:actions.edit")}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                }
              />
            )}

            {canWrite && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="ghost" title={t("common:actions.delete")}>
                    <Trash2Icon className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>

                <AlertDialogContent>
                  <AlertDialogHeader className="items-center text-center">
                    <div className="bg-destructive/20 dark:bg-destructive/35 mx-auto mb-2 flex size-12 items-center justify-center rounded-full">
                      <TriangleAlertIcon className="text-destructive size-6" />
                    </div>
                    <AlertDialogTitle>{t("ponds:details.links.delete_title")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("ponds:details.links.delete_description", { name: link.name })}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t("common:actions.cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-white hover:bg-destructive/90"
                      onClick={() => deleteLink(link.id)}
                    >
                      {t("common:actions.delete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )
      },
    },
  ]

  const table = useReactTable({
    data: links,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <LinkIcon className="h-5 w-5" />
          {t("ponds:details.links.title")}
        </h2>

        {canWrite && (
          <LinkDialog
            pondId={pondId}
            forcePasswordForLinks={forcePasswordForLinks}
            forceExpirationDate={forceExpirationDate}
            minLengthPassword={minLengthPassword}
            maxLinkDuration={maxLinkDuration}
            trigger={
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                {t("ponds:details.links.create_button")}
              </Button>
            }
          />
        )}
      </div>

      <div className="rounded-2xl border bg-background p-4">
        {links.length > 0 && (
          <Input
            placeholder={t("ponds:details.links.search_placeholder")}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="mb-3 max-w-sm"
          />
        )}

        {links.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            {t("ponds:details.links.empty")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
