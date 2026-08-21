import { useState, type KeyboardEvent, type ReactNode } from "react"
import { AlertTriangle, Command, FileText, Info, LoaderCircle, RotateCcw, Trash2, X } from "lucide-react"

import { Button } from "../components/button"
import { Input } from "../components/input"
import { Textarea } from "../components/textarea"
import { TagsInput } from "./TagsInput"
import { formatTimestamp } from "./timestamp"
import type { MetaField, MetaProps } from "./types"

export function Meta(props: MetaProps) {
  if (props.status === "loading" && !props.note) {
    return <MetaLoading />
  }

  if (!props.projectLoaded) {
    return (
      <MetaEmpty
        title="No Lotes project"
        description={props.errorMessage ?? "Open or initialize a Lotes project to inspect note metadata."}
        onRefresh={props.onRefresh}
      />
    )
  }

  if (!props.note) {
    return <MetaEmpty title="No active note" description="Open a Markdown note from this Lotes project in the active editor." onRefresh={props.onRefresh} />
  }

  const disabled = props.readonly
  const actionsDisabled = disabled || Boolean(props.savingKey)

  return (
    <div className="min-w-0 pb-3 text-sm">
      <header className="border-b px-3 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-medium" title={props.note.title}>
              {props.note.title}
            </h2>
            <p className="truncate text-xs text-muted-foreground" title={props.note.path}>
              {props.note.path}
            </p>
          </div>
          <LoaderCircle
            className={`size-4 shrink-0 text-muted-foreground ${props.savingKey ? "animate-spin" : "invisible"}`}
            aria-label={props.savingKey ? "Saving" : undefined}
            aria-hidden={props.savingKey ? undefined : true}
          />
        </div>
        {props.readonlyReason && <p className="mt-2 rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">{props.readonlyReason}</p>}
        {props.errorMessage && (
          <div className="mt-2 flex gap-2 rounded-md bg-destructive/10 px-2 py-1.5 text-xs text-destructive" role="alert">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{props.errorMessage}</span>
          </div>
        )}
        <span className="sr-only" role="status" aria-live="polite">
          {props.savingKey ? "Saving metadata" : ""}
        </span>
      </header>

      <MetaGroup title="Properties" icon={<Info />}>
        <div className="space-y-3 px-3 py-2">
          <div className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] items-start gap-x-2">
            <label className="flex min-h-8 items-center text-xs font-medium" htmlFor="meta-tags">
              Tags
            </label>
            <TagsEditor options={props.tags} value={props.note.tags} disabled={disabled} onChange={props.onTagsChange} />
          </div>

          {props.fields.map((field) => (
            <MetaFieldRow
              key={field.key}
              field={field}
              disabled={disabled}
              saving={props.savingKey === field.key}
              onChange={(value) => props.onFieldChange(field.key, value)}
              onRemove={() => props.onFieldRemove(field.key)}
            />
          ))}

          {props.fields.length === 0 && <p className="py-2 text-xs text-muted-foreground">No custom properties are configured or stored.</p>}
        </div>
      </MetaGroup>

      <MetaGroup title="Info" icon={<Info />}>
        <div className="space-y-2 px-3 py-2">
          <InfoItem label="Path" value={props.note.path} />
          <InfoItem label="Created" value={formatTimestamp(props.note.createdAt, { includeSeconds: true })} />
          <InfoItem label="Modified" value={formatTimestamp(props.note.updatedAt, { includeSeconds: true })} />
          <InfoItem label="Words" value={props.note.words.toLocaleString()} />
          <InfoItem label="Size" value={formatBytes(props.note.size)} />
          {props.note.trashedAt && <InfoItem label="Trashed" value={formatTimestamp(props.note.trashedAt, { includeSeconds: true })} />}
        </div>
      </MetaGroup>

      <MetaGroup title="Actions" icon={<Command />}>
        <div className="flex flex-col gap-2 px-3 py-2">
          {props.note.trashedAt === null ? (
            <Button variant="outline" size="sm" disabled={actionsDisabled} onClick={props.onTrash}>
              <Trash2 /> Move to Trash
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" disabled={actionsDisabled} onClick={props.onRestore}>
                <RotateCcw /> Restore
              </Button>
              <Button variant="destructive" size="sm" disabled={actionsDisabled} onClick={props.onDeletePermanently}>
                <Trash2 /> Delete Permanently
              </Button>
            </>
          )}
        </div>
      </MetaGroup>

    </div>
  )
}

function TagsEditor({
  options: initialOptions,
  value: initialValue,
  disabled,
  onChange,
}: {
  options: string[]
  value: string[]
  disabled: boolean
  onChange: (value: string[]) => void
}) {
  const optionsSource = stableValue(initialOptions)
  const valueSource = stableValue(initialValue)
  const [optionsState, setOptionsState] = useState({ source: optionsSource, value: initialOptions })
  const [valueState, setValueState] = useState({ source: valueSource, value: initialValue })
  const options = optionsState.source === optionsSource ? optionsState.value : initialOptions
  const value = valueState.source === valueSource ? valueState.value : initialValue

  return (
    <TagsInput
      id="meta-tags"
      options={options}
      onOptionsChange={(nextOptions) => setOptionsState({ source: optionsSource, value: nextOptions })}
      value={value}
      onChange={(nextValue) => {
        setValueState({ source: valueSource, value: nextValue })
        onChange(nextValue)
      }}
      disabled={disabled}
    />
  )
}

function MetaFieldRow({
  field,
  disabled,
  saving,
  onChange,
  onRemove,
}: {
  field: MetaField
  disabled: boolean
  saving: boolean
  onChange: (value: unknown) => void
  onRemove: () => void
}) {
  const hasValue = field.value !== undefined
  const canRemove = hasValue && !field.required
  const inputId = `meta-field-${field.key}`

  return (
    <div className="group grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] items-start gap-x-2 gap-y-1.5">
      <div className="flex min-w-0 min-h-8 items-center gap-1">
        <label className="min-w-0 flex-1 truncate text-xs font-medium" htmlFor={inputId} title={field.key}>
          {field.label}
          {field.required && (
            <span className="ml-0.5 text-destructive" aria-label="required">
              *
            </span>
          )}
        </label>
        <LoaderCircle
          className={`size-3 shrink-0 text-muted-foreground ${saving ? "animate-spin" : "invisible"}`}
          aria-label={saving ? "Saving" : undefined}
          aria-hidden={saving ? undefined : true}
        />
        {canRemove && (
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`${field.source === "external" ? "Delete" : "Clear"} ${field.label}`}
            className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          >
            <X />
          </Button>
        )}
      </div>
      <div className="min-w-0">
        <FieldControl id={inputId} field={field} disabled={disabled} onChange={onChange} onRemove={onRemove} />
      </div>
      {field.description && (
        <p id={`${inputId}-description`} className="col-start-2 text-xs leading-relaxed text-muted-foreground">
          {field.description}
        </p>
      )}
    </div>
  )
}

function FieldControl({
  id,
  field,
  disabled,
  onChange,
  onRemove,
}: {
  id: string
  field: MetaField
  disabled: boolean
  onChange: (value: unknown) => void
  onRemove: () => void
}) {
  if (field.kind === "boolean") {
    return (
      <label className="flex min-h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-xs">
        <input
          id={id}
          type="checkbox"
          checked={field.value === true}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 accent-primary"
        />
        <span>{field.value === true ? "True" : "False"}</span>
      </label>
    )
  }

  if (field.kind === "enum") {
    const selectedIndex = field.enumValues?.findIndex((value) => Object.is(value, field.value)) ?? -1
    return (
      <select
        id={id}
        value={selectedIndex < 0 ? "" : String(selectedIndex)}
        disabled={disabled}
        required={field.required}
        aria-describedby={field.description ? `${id}-description` : undefined}
        onChange={(event) => {
          if (event.target.value === "") {
            onRemove()
            return
          }
          onChange(field.enumValues?.[Number(event.target.value)])
        }}
        className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        {field.required ? (
          <option value="" disabled>
            Select a value
          </option>
        ) : (
          <option value="">Not set</option>
        )}
        {field.enumValues?.map((value, index) => (
          <option key={`${typeof value}:${value}`} value={index}>
            {String(value)}
          </option>
        ))}
      </select>
    )
  }

  if (field.kind === "string-array" || field.kind === "json") {
    return <JsonField id={id} field={field} disabled={disabled} onChange={onChange} onRemove={onRemove} />
  }

  return <ScalarField id={id} field={field} disabled={disabled} onChange={onChange} onRemove={onRemove} />
}

function ScalarField({
  id,
  field,
  disabled,
  onChange,
  onRemove,
}: {
  id: string
  field: MetaField
  disabled: boolean
  onChange: (value: unknown) => void
  onRemove: () => void
}) {
  const initial = field.value === undefined ? "" : String(field.value)
  const [draftState, setDraftState] = useState({ source: initial, value: initial })
  const [errorState, setErrorState] = useState<{ source: string; value: string | null }>({ source: initial, value: null })
  const draft = draftState.source === initial ? draftState.value : initial
  const error = errorState.source === initial ? errorState.value : null
  const setDraft = (value: string) => setDraftState({ source: initial, value })
  const setError = (value: string | null) => setErrorState({ source: initial, value })

  const commit = (raw: string) => {
    if (raw === "") {
      if (field.required) {
        setError(`${field.label} is required.`)
      } else if (field.value !== undefined) {
        setError(null)
        onRemove()
      }
      return
    }

    if (field.kind === "number") {
      const number = Number(raw)
      if (!Number.isFinite(number)) {
        setError("Enter a valid number.")
        return
      }
      if (field.integer && !Number.isInteger(number)) {
        setError("Enter a whole number.")
        return
      }
      if (field.minimum !== undefined && number < field.minimum) {
        setError(`Minimum: ${field.minimum}`)
        return
      }
      if (field.maximum !== undefined && number > field.maximum) {
        setError(`Maximum: ${field.maximum}`)
        return
      }
      setError(null)
      if (!Object.is(number, field.value)) onChange(number)
      return
    }

    if (field.minLength !== undefined && raw.length < field.minLength) {
      setError(`Use at least ${field.minLength} characters.`)
      return
    }
    if (field.maxLength !== undefined && raw.length > field.maxLength) {
      setError(`Use at most ${field.maxLength} characters.`)
      return
    }
    if (field.pattern) {
      try {
        if (!new RegExp(field.pattern).test(raw)) {
          setError("Value does not match the required format.")
          return
        }
      } catch {
        setError("The schema contains an invalid pattern.")
        return
      }
    }
    setError(null)
    if (raw !== field.value) onChange(raw)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur()
    if (event.key === "Escape") {
      event.currentTarget.value = initial
      setDraft(initial)
      setError(null)
      event.currentTarget.blur()
    }
  }

  return (
    <>
      <Input
        id={id}
        type={field.kind === "number" ? "number" : "text"}
        value={draft}
        disabled={disabled}
        required={field.required}
        min={field.minimum}
        max={field.maximum}
        step={field.integer ? 1 : "any"}
        minLength={field.minLength}
        maxLength={field.maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : field.description ? `${id}-description` : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-8 text-xs"
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

function JsonField({
  id,
  field,
  disabled,
  onChange,
  onRemove,
}: {
  id: string
  field: MetaField
  disabled: boolean
  onChange: (value: unknown) => void
  onRemove: () => void
}) {
  const initial = field.value === undefined ? "" : JSON.stringify(field.value, null, 2)
  const [draftState, setDraftState] = useState({ source: initial, value: initial })
  const [errorState, setErrorState] = useState<{ source: string; value: string | null }>({ source: initial, value: null })
  const draft = draftState.source === initial ? draftState.value : initial
  const error = errorState.source === initial ? errorState.value : null
  const setDraft = (value: string) => setDraftState({ source: initial, value })
  const setError = (value: string | null) => setErrorState({ source: initial, value })

  const commit = (raw: string) => {
    if (!raw.trim()) {
      if (field.required) setError(`${field.label} is required.`)
      else if (field.value !== undefined) onRemove()
      return
    }
    try {
      const value: unknown = JSON.parse(raw)
      if (field.kind === "string-array" && (!Array.isArray(value) || !value.every((item) => typeof item === "string"))) {
        setError("Enter a JSON array containing only strings.")
        return
      }
      setError(null)
      if (stableValue(value) !== stableValue(field.value)) onChange(value)
    } catch {
      setError("Enter valid JSON.")
    }
  }

  return (
    <>
      <Textarea
        id={id}
        value={draft}
        disabled={disabled}
        rows={field.kind === "string-array" ? 2 : 4}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : field.description ? `${id}-description` : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") event.currentTarget.blur()
          if (event.key === "Escape") {
            event.currentTarget.value = initial
            setDraft(initial)
            setError(null)
            event.currentTarget.blur()
          }
        }}
        className="min-h-14 font-mono text-xs"
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

function MetaGroup({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b last:border-b-0">
      <h3 className="flex items-center gap-1.5 bg-muted/35 px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase [&_svg]:size-3.5">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate text-right" title={value}>
        {value || "Not set"}
      </span>
    </div>
  )
}

function MetaLoading() {
  return (
    <div className="space-y-3 p-3" aria-label="Loading metadata">
      <div className="h-10 animate-pulse rounded-lg bg-muted" />
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-8 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}

function MetaEmpty({ title, description, onRefresh }: { title: string; description: string; onRefresh: () => void }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center">
      <FileText className="size-6 text-muted-foreground" />
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRefresh}>
        Refresh
      </Button>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB"]
  let value = bytes / 1024
  let unit = units[0]
  for (let index = 1; value >= 1024 && index < units.length; index += 1) {
    value /= 1024
    unit = units[index]
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${unit}`
}

function stableValue(value: unknown): string {
  return value === undefined ? "unset" : (JSON.stringify(value) ?? String(value))
}
