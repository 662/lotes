import React, { ReactNode, useState } from "react"
import { Input } from "../components/input"
import { Info, X } from "lucide-react"
import { TagsInput } from "./TagsInput"
import { Button } from "../components/button"

type Props = {}

export const Meta = (props: Props) => {
  return (
    <div>
      <MetaProperty />
      <MetaInfo />
    </div>
  )
}

const MetaGroup = ({ children }: { children: ReactNode }) => <div className="mb-4 flex flex-col gap-2 border-t first-of-type:border-none">{children}</div>

const MetaProperty = () => {
  const [allTags, setAllTags] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  return (
    <MetaGroup>
      <div className="flex items-center gap-1 border-b p-2">
        <Info size={16} />
        General
      </div>
      <div className="grid grid-cols-[min-content_1fr] items-center gap-1 px-1">
        <span className="flex items-center justify-between">
          <span className="text-xs">TagsTagsTagsTags</span>
          <Button variant="ghost" size="icon-xs">
            <X size={8} />
          </Button>
        </span>
        <Input value="12131231" />
        <span className="group flex items-center justify-between">
          <span className="text-xs">Tags</span>
          <Button variant="ghost" size="icon-xs" className="opacity-0 transition-opacity group-hover:opacity-100">
            <X size={8} />
          </Button>
        </span>
        <TagsInput options={allTags} onOptionsChange={setAllTags} value={tags} onChange={setTags} />
      </div>
    </MetaGroup>
  )
}

const MetaInfo = () => {
  return (
    <MetaGroup>
      <div className="flex items-center gap-1 border-b p-2">
        <Info size={16} />
        Info
      </div>
      <InfoItem label="Modified" value="May 29, 2026" />
      <InfoItem label="Created" value="May 29, 2026" />
      <InfoItem label="Words" value="398" />
      <InfoItem label="Size" value="16.8 KB" />
    </MetaGroup>
  )
}

const InfoItem = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between px-2 text-xs">
    <span>{label}</span>
    <span className="text-gray-500">{value}</span>
  </div>
)
