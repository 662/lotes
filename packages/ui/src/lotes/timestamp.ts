import { parseTimestamp } from "@lotes/core"

export function formatTimestamp(value: string, options: { includeSeconds?: boolean } = {}): string {
  if (!value) return "Not set"

  const parts = parseTimestamp(value)
  if (parts === null) return value

  const date = `${parts.year.toString().padStart(4, "0")}-${pad(parts.month)}-${pad(parts.day)}`
  if (!parts.hasTime) return date

  const time = `${pad(parts.hour)}:${pad(parts.minute)}`
  return options.includeSeconds ? `${date} ${time}:${pad(parts.second)}` : `${date} ${time}`
}

function pad(value: number): string {
  return value.toString().padStart(2, "0")
}
