import { posix } from "node:path"

export interface AssetLinkReplacement {
  readonly start: number
  readonly end: number
  readonly replacement: string
}

interface DestinationSpan {
  readonly start: number
  readonly end: number
}

export function createAssetMarkdownLink(
  notePath: string,
  assetPath: string,
  displayName: string,
  mediaType: string | null
): string {
  const note = normalizeProjectPath(notePath, "notePath")
  const asset = normalizeProjectPath(assetPath, "assetPath")
  const destination = encodeRelativePath(posix.relative(posix.dirname(note), asset))
  const label = escapeMarkdownLabel(displayName)

  return mediaType?.toLowerCase().startsWith("image/") ? `![${label}](${destination})` : `[${label}](${destination})`
}

export function findAssetLinkReplacements(
  content: string,
  notePath: string,
  oldAssetPath: string,
  newAssetPath: string
): readonly AssetLinkReplacement[] {
  const note = normalizeProjectPath(notePath, "notePath")
  const oldAsset = normalizeProjectPath(oldAssetPath, "oldAssetPath")
  const newAsset = normalizeProjectPath(newAssetPath, "newAssetPath")
  const noteDirectory = posix.dirname(note)
  const replacementPath = encodeRelativePath(posix.relative(noteDirectory, newAsset))
  const excluded = markCode(content)
  const spans = [...findInlineDestinations(content, excluded), ...findReferenceDestinations(content, excluded)]
  const seen = new Set<number>()
  const replacements: AssetLinkReplacement[] = []

  for (const span of spans) {
    if (seen.has(span.start)) {
      continue
    }

    const rawDestination = content.slice(span.start, span.end)
    const suffixStart = findSuffixStart(rawDestination)
    const rawPath = suffixStart < 0 ? rawDestination : rawDestination.slice(0, suffixStart)
    const suffix = suffixStart < 0 ? "" : rawDestination.slice(suffixStart)
    const resolved = resolveLocalDestination(noteDirectory, rawPath)

    if (resolved !== oldAsset) {
      continue
    }

    seen.add(span.start)
    replacements.push({
      start: span.start,
      end: span.end,
      replacement: replacementPath + suffix,
    })
  }

  return replacements.sort((left, right) => left.start - right.start)
}

function normalizeProjectPath(value: string, name: string): string {
  if (!value || value.includes("\0") || value.includes("\\") || value.startsWith("/") || value.endsWith("/")) {
    throw new TypeError(`${name} must be a non-empty project-relative POSIX file path`)
  }

  const segments = value.split("/")
  if (segments.some((segment) => segment === "..")) {
    throw new TypeError(`${name} must not contain parent-directory traversal`)
  }

  const normalized = posix.normalize(value)
  if (normalized === "." || normalized === ".." || normalized.startsWith("../") || posix.isAbsolute(normalized)) {
    throw new TypeError(`${name} must be a project-relative file path`)
  }

  return normalized.startsWith("./") ? normalized.slice(2) : normalized
}

function encodeRelativePath(value: string): string {
  return value
    .split("/")
    .map((segment) => (segment === "." || segment === ".." ? segment : encodePathSegment(segment)))
    .join("/")
}

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

function escapeMarkdownLabel(value: string): string {
  return value.replace(/[\\\[\]]/g, "\\$&")
}

function resolveLocalDestination(noteDirectory: string, rawPath: string): string | null {
  if (!rawPath || rawPath.startsWith("/") || rawPath.startsWith("\\")) {
    return null
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(unescapeMarkdownPunctuation(rawPath))
  } catch {
    return null
  }

  if (
    !decoded ||
    decoded.startsWith("/") ||
    decoded.startsWith("\\") ||
    decoded.includes("\0") ||
    decoded.includes("\\") ||
    /^[a-z][a-z\d+.-]*:/i.test(decoded)
  ) {
    return null
  }

  const resolved = posix.normalize(posix.join(noteDirectory, decoded))
  if (resolved === "." || resolved === ".." || resolved.startsWith("../") || posix.isAbsolute(resolved)) {
    return null
  }

  return resolved
}

function unescapeMarkdownPunctuation(value: string): string {
  return value.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]^_`{|}~])/g, "$1")
}

function findSuffixStart(destination: string): number {
  for (let index = 0; index < destination.length; index += 1) {
    if (destination[index] === "\\") {
      index += 1
    } else if (destination[index] === "?" || destination[index] === "#") {
      return index
    }
  }
  return -1
}

function findInlineDestinations(content: string, excluded: Uint8Array): DestinationSpan[] {
  const spans: DestinationSpan[] = []

  for (let index = 0; index < content.length - 1; index += 1) {
    if (content[index] !== "]" || content[index + 1] !== "(" || excluded[index] || isEscaped(content, index)) {
      continue
    }
    if (findLabelStart(content, index, excluded) < 0) {
      continue
    }

    let cursor = index + 2
    while (cursor < content.length && (content[cursor] === " " || content[cursor] === "\t")) {
      cursor += 1
    }

    const parsed = parseDestination(content, cursor, content.length, true)
    if (parsed && rangeIsAvailable(excluded, parsed.start, parsed.end)) {
      spans.push(parsed)
      index = Math.max(index, parsed.end - 1)
    }
  }

  return spans
}

function findLabelStart(content: string, closingBracket: number, excluded: Uint8Array): number {
  let depth = 0

  for (let index = closingBracket - 1; index >= 0; index -= 1) {
    if (excluded[index] || isEscaped(content, index)) {
      continue
    }
    if (content[index] === "]") {
      depth += 1
    } else if (content[index] === "[") {
      if (depth === 0) {
        return index
      }
      depth -= 1
    }
  }

  return -1
}

function findReferenceDestinations(content: string, excluded: Uint8Array): DestinationSpan[] {
  const spans: DestinationSpan[] = []
  let lineStart = 0

  while (lineStart < content.length) {
    const newline = content.indexOf("\n", lineStart)
    const lineEnd = newline < 0 ? content.length : newline
    if (!excluded[lineStart]) {
      const line = content.slice(lineStart, lineEnd)
      const definition = /^ {0,3}\[(?:\\.|[^\]\\])+\]:[ \t]*/.exec(line)
      if (definition) {
        let destinationStart = lineStart + definition[0].length
        let destinationLimit = lineEnd

        if (destinationStart === lineEnd && newline >= 0) {
          destinationStart = lineEnd + 1
          destinationLimit = content.indexOf("\n", destinationStart)
          destinationLimit = destinationLimit < 0 ? content.length : destinationLimit
          let indentation = 0
          while (indentation < 3 && content[destinationStart] === " ") {
            destinationStart += 1
            indentation += 1
          }
        }

        const parsed = parseDestination(content, destinationStart, destinationLimit, false)
        if (parsed && rangeIsAvailable(excluded, parsed.start, parsed.end)) {
          spans.push(parsed)
        }
      }
    }
    lineStart = lineEnd + 1
  }

  return spans
}

function parseDestination(content: string, start: number, limit: number, inline: boolean): DestinationSpan | null {
  if (start >= limit) {
    return null
  }

  if (content[start] === "<") {
    let cursor = start + 1
    while (cursor < limit && content[cursor] !== "\n") {
      if (/\s/.test(content[cursor])) {
        return null
      }
      if (content[cursor] === ">" && !isEscaped(content, cursor)) {
        const span = { start: start + 1, end: cursor }
        return validDestinationTail(content, cursor + 1, limit, inline) ? span : null
      }
      cursor += content[cursor] === "\\" ? 2 : 1
    }
    return null
  }

  let cursor = start
  let parentheses = 0
  while (cursor < limit) {
    const character = content[cursor]
    if (character === "\\") {
      cursor += 2
      continue
    }
    if (/\s/.test(character)) {
      break
    }
    if (character === "(") {
      parentheses += 1
    } else if (character === ")") {
      if (parentheses === 0) {
        break
      }
      parentheses -= 1
    }
    cursor += 1
  }

  if (cursor === start || parentheses !== 0 || !validDestinationTail(content, cursor, limit, inline)) {
    return null
  }
  return { start, end: cursor }
}

function validDestinationTail(content: string, start: number, limit: number, inline: boolean): boolean {
  let cursor = start
  const hadWhitespace = cursor < limit && /\s/.test(content[cursor])
  while (cursor < limit && /\s/.test(content[cursor])) {
    cursor += 1
  }

  if (inline && content[cursor] === ")") {
    return true
  }
  if (!inline && cursor === limit) {
    return true
  }
  if (!hadWhitespace || cursor >= limit) {
    return false
  }

  const opener = content[cursor]
  const closer = opener === "(" ? ")" : opener === '"' || opener === "'" ? opener : ""
  if (!closer) {
    return false
  }

  cursor += 1
  while (cursor < limit) {
    if (content[cursor] === closer && !isEscaped(content, cursor)) {
      cursor += 1
      break
    }
    cursor += content[cursor] === "\\" ? 2 : 1
  }
  while (cursor < limit && /\s/.test(content[cursor])) {
    cursor += 1
  }

  return inline ? content[cursor] === ")" : cursor === limit
}

function markCode(content: string): Uint8Array {
  const excluded = new Uint8Array(content.length)
  let lineStart = 0
  let fence: { character: string; length: number; start: number } | null = null

  while (lineStart < content.length) {
    const newline = content.indexOf("\n", lineStart)
    const lineEnd = newline < 0 ? content.length : newline
    const line = content.slice(lineStart, lineEnd).replace(/\r$/, "")

    if (fence) {
      const closing = /^ {0,3}(`+|~+)[ \t]*$/.exec(line)
      if (closing && closing[1][0] === fence.character && closing[1].length >= fence.length) {
        excluded.fill(1, fence.start, newline < 0 ? lineEnd : lineEnd + 1)
        fence = null
      }
    } else {
      const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (opening && (opening[1][0] !== "`" || !opening[2].includes("`"))) {
        fence = { character: opening[1][0], length: opening[1].length, start: lineStart }
      }
    }

    lineStart = lineEnd + 1
  }

  if (fence) {
    excluded.fill(1, fence.start)
  }

  for (let index = 0; index < content.length; index += 1) {
    if (excluded[index] || content[index] !== "`") {
      continue
    }

    const runStart = index
    while (index < content.length && content[index] === "`") {
      index += 1
    }
    const runLength = index - runStart
    const closing = findMatchingBacktickRun(content, excluded, index, runLength)
    if (closing >= 0) {
      excluded.fill(1, runStart, closing + runLength)
      index = closing + runLength - 1
    } else {
      index -= 1
    }
  }

  return excluded
}

function findMatchingBacktickRun(content: string, excluded: Uint8Array, start: number, length: number): number {
  for (let index = start; index < content.length; index += 1) {
    if (excluded[index] || content[index] !== "`") {
      continue
    }
    const runStart = index
    while (index < content.length && content[index] === "`") {
      index += 1
    }
    if (index - runStart === length) {
      return runStart
    }
    index -= 1
  }
  return -1
}

function rangeIsAvailable(excluded: Uint8Array, start: number, end: number): boolean {
  for (let index = start; index < end; index += 1) {
    if (excluded[index]) {
      return false
    }
  }
  return true
}

function isEscaped(content: string, index: number): boolean {
  let backslashes = 0
  for (let cursor = index - 1; cursor >= 0 && content[cursor] === "\\"; cursor -= 1) {
    backslashes += 1
  }
  return backslashes % 2 === 1
}
