"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "lucide-react"
import { Input } from "../components/input"
import { Button } from "../components/button"
import { cn } from "../lib/utils"


interface SearchProps {
  placeholder?: string
  defaultValue?: string
  debounce?: number
  className?: string
  onSearch: (keyword: string) => void
}

export function SearchInput({
  placeholder = "Search…",
  defaultValue = "",
  debounce = 300,
  className,
  onSearch,
}: SearchProps) {
  const [value, setValue] = React.useState(defaultValue)
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelDebounce = React.useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value

    setValue(nextValue)
    cancelDebounce()

    timerRef.current = setTimeout(() => {
      onSearch(nextValue.trim())
    }, debounce)
  }

  const handleClear = () => {
    cancelDebounce()
    setValue("")
    onSearch("")
  }

  React.useEffect(() => cancelDebounce, [cancelDebounce])

  return (
    <div
      className={cn(
        "flex items-center gap-2 border-b px-2 py-2",
        className
      )}
    >
      <div className="relative flex-1">
        <SearchIcon
          aria-hidden="true"
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />

        <Input
          type="search"
          value={value}
          placeholder={placeholder}
          aria-label={placeholder}
          className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
          onChange={handleChange}
        />

        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="清空搜索"
            className="absolute right-1 top-1/2 size-7 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={handleClear}
          >
            <XIcon className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}