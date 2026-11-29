import { useEffect, useId, useRef, useState } from 'react'

export function Select({
  value,
  options,
  onChange,
  label,
}: {
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  label: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function close(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    const buttons =
      root.current?.querySelectorAll<HTMLButtonElement>('[role=option]')
    buttons?.[
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      )
    ]?.focus()
    return () => document.removeEventListener('pointerdown', close)
  }, [open, options, value])
  return (
    <div className="select-control" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        <span>
          {options.find((option) => option.value === value)?.label ?? '请选择'}
        </span>
        <span aria-hidden="true">⌄</span>
      </button>
      {open && (
        <div
          className="select-menu"
          role="listbox"
          aria-label={label}
          id={id}
          onKeyDown={(event) => {
            const buttons = Array.from(
              root.current!.querySelectorAll<HTMLButtonElement>(
                '[role=option]',
              ),
            )
            const index = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            )
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              event.preventDefault()
              const target =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? buttons.length - 1
                    : (index +
                        (event.key === 'ArrowDown' ? 1 : -1) +
                        buttons.length) %
                      buttons.length
              buttons[target]?.focus()
            }
            if (event.key === 'Escape' || event.key === 'Tab') {
              setOpen(false)
              if (event.key === 'Escape') {
                event.preventDefault()
                trigger.current?.focus()
              }
            }
          }}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
                trigger.current?.focus()
              }}
            >
              {option.label}
              {option.value === value && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
