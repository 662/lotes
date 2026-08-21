import { ArrowDown, ArrowUp } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../components/dropdown-menu"
import { Button } from "../components/button"
import { LibrarySort } from "./types"

const sortOptions: Array<{
  value: LibrarySort
  label: string
  direction: "asc" | "desc"
}> = [
  { value: "createAtDesc", label: "Created At", direction: "desc" },
  { value: "createAtAsc", label: "Created At", direction: "asc" },
  { value: "updateAtDesc", label: "Updated At", direction: "desc" },
  { value: "updateAtAsc", label: "Updated At", direction: "asc" },
  { value: "titleDesc", label: "Title", direction: "desc" },
  { value: "titleAsc", label: "Title", direction: "asc" },
]

export const SortMenu = ({
  sortBy,
  onSortChange,
}: {
  sortBy: LibrarySort
  onSortChange: (sortBy: LibrarySort) => void
}) => {
  const selectedOption =
    sortOptions.find((option) => option.value === sortBy) ?? sortOptions[0]

  const handleValueChange = (value: string) => {
    if (sortOptions.some((option) => option.value === value)) {
      onSortChange(value as LibrarySort)
    }
  }

  const SelectedIcon = selectedOption.direction === "desc" ? ArrowDown : ArrowUp

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="lg"
            className="text-xs font-normal"
            aria-label={`Sort by ${selectedOption.label}`}
          >
            <SelectedIcon className="size-4" />
            {selectedOption.label}
          </Button>
        }
      />

      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuRadioGroup
            value={sortBy}
            onValueChange={handleValueChange}
          >
            {sortOptions.map(({ value, label, direction }) => {
              const Icon = direction === "desc" ? ArrowDown : ArrowUp

              return (
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  closeOnClick
                  className="text-xs"
                >
                  <Icon className="size-4" />
                  {label}
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
