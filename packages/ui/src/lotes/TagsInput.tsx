import * as React from "react"
import {
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "../components/combobox"
import { CreatableCombobox, ComboboxItemCreatable, isCreatableItem, CreatableItem } from "../components/creatable-combobox"

type TagLabel = string

export type TagsInputProps = {
  id?: string
  options: string[]
  value: string[]
  onChange: (value: string[]) => void
  onOptionsChange: (options: string[]) => void
  disabled?: boolean
}
export function TagsInput({ id, options, value, onChange, onOptionsChange, disabled }: TagsInputProps) {
  const anchor = useComboboxAnchor()

  const handleCreateValue = (v: string) => {
    const newTag = v.trim()
    if (!newTag || value.includes(newTag)) return
    onOptionsChange([...new Set([...options, newTag])].sort((a, b) => a.localeCompare(b)))
    onChange([...value, newTag])
  }

  return (
    <CreatableCombobox
      multiple
      disabled={disabled}
      autoHighlight
      items={options}
      value={value}
      onValueChange={(value) => {
        onChange(value as string[])
      }}
      onCreateValue={handleCreateValue}
    >
      <ComboboxChips ref={anchor} className="w-full">
        <ComboboxValue>
          {(values: TagLabel[]) => (
            <React.Fragment>
              {values.map((value: TagLabel) => (
                <ComboboxChip key={value}>{value}</ComboboxChip>
              ))}
              <ComboboxChipsInput id={id} />
            </React.Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>No tag match.</ComboboxEmpty>
        <ComboboxList>
          {(item: TagLabel | CreatableItem) =>
            isCreatableItem(item as CreatableItem) ? (
              <ComboboxItemCreatable key="__create__" value={item as CreatableItem} />
            ) : (
              <ComboboxItem key={item as TagLabel} value={item as TagLabel}>
                {item as TagLabel}
              </ComboboxItem>
            )
          }
        </ComboboxList>
      </ComboboxContent>
    </CreatableCombobox>
  )
}
