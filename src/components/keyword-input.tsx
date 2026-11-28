import { TextInput, type TextInputProps } from '@/components/ui/input'
import { useKeywordInput } from '@/lib/hooks/use-keyword-input'

type KeywordInputProps = Omit<
  TextInputProps,
  'type' | 'onChange' | 'onEnter' | 'onCompositionStart' | 'onCompositionEnd'
> & {
  onSearch: (query: string) => void
}

export function KeywordInput({ value, onSearch, ...props }: KeywordInputProps) {
  const { value: draft, onChange, onCompositionStart, onCompositionEnd, submit } = useKeywordInput(
    value == null ? '' : String(value),
    onSearch,
  )
  return (
    <TextInput
      {...props}
      type="search"
      enterKeyHint="search"
      value={draft}
      onChange={onChange}
      onCompositionStart={onCompositionStart}
      onCompositionEnd={onCompositionEnd}
      onEnter={submit}
    />
  )
}
