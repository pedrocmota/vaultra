import {useEffect} from 'react'

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'password', 'email', 'url', 'tel', 'number'])

function acceptsText(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) {
    return true
  }

  if (target instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(target.type)
  }

  return target instanceof HTMLElement && target.isContentEditable
}

export function useContextMenuGuard(): void {
  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      if (!acceptsText(event.target)) {
        event.preventDefault()
      }
    }

    window.addEventListener('contextmenu', onContextMenu)

    return () => window.removeEventListener('contextmenu', onContextMenu)
  }, [])
}