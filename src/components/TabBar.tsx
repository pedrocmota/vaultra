import {useRef, useState} from 'react'
import {closeTab, newTab} from '@/state/actions'
import {useStore, useT} from '@/state/store'

const DRAG_THRESHOLD = 4

interface TabDrag {
  tabId: string,
  index: number
}

function insertionIndex(bar: HTMLElement, x: number): number {
  const tabs = Array.from(bar.querySelectorAll<HTMLElement>('.tab'))

  for (let index = 0; index < tabs.length; index += 1) {
    const rect = tabs[index].getBoundingClientRect()

    if (x < rect.left + rect.width / 2) {
      return index
    }
  }

  return tabs.length
}

export function TabBar() {
  const t = useT()
  const tabs = useStore((s) => s.tabs)
  const activeTabId = useStore((s) => s.activeTabId)
  const setActiveTab = useStore((s) => s.setActiveTab)
  const moveTab = useStore((s) => s.moveTab)
  const barRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<TabDrag | null>(null)

  const startTabDrag = (event: React.MouseEvent, tabId: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('.close')) {
      return
    }

    const startX = event.clientX
    let active = false
    let index = -1

    const move = (e: MouseEvent) => {
      if (!active) {
        if (Math.abs(e.clientX - startX) < DRAG_THRESHOLD) {
          return
        }

        active = true
        document.body.style.cursor = 'grabbing'
      }

      if (barRef.current) {
        index = insertionIndex(barRef.current, e.clientX)
        setDrag({tabId, index})
      }
    }

    const up = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      document.body.style.cursor = ''
      setDrag(null)

      if (active && index >= 0) {
        moveTab(tabId, index)
      }
    }

    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  const draggedIndex = drag ? tabs.findIndex((tab) => tab.id === drag.tabId) : -1
  const markerIndex =
    drag && drag.index !== draggedIndex && drag.index !== draggedIndex + 1 ? drag.index : -1

  return (
    <div className="tabbar" ref={barRef}>
      {tabs.map((tab, position) => {
        const title = tab.connecting
          ? t('tab.connecting')
          : tab.site
            ? tab.site.name || tab.site.host
            : t('tab.newTab')

        const color = tab.site?.color ?? null
        const active = tab.id === activeTabId
        const classes = ['tab']

        if (active) {
          classes.push('active')
        }

        if (drag?.tabId === tab.id) {
          classes.push('dragging')
        }

        if (markerIndex === position) {
          classes.push('drop-before')
        }

        if (markerIndex === tabs.length && position === tabs.length - 1) {
          classes.push('drop-after')
        }

        return (
          <div
            key={tab.id}
            className={classes.join(' ')}
            style={
              color
                ? {
                  borderTop: `3px solid ${color}`,
                  background: active
                    ? `color-mix(in srgb, ${color} 18%, var(--bg-elev))`
                    : undefined
                }
                : undefined
            }
            onClick={() => setActiveTab(tab.id)}
            onMouseDown={(e) => {
              if (e.button === 1) {
                e.preventDefault()
                void closeTab(tab.id)

                return
              }

              startTabDrag(e, tab.id)
            }}
            title={tab.site ? `${tab.site.host}:${tab.site.port}` : undefined}
          >
            <span
              className="dot"
              style={{
                background: tab.sessionId
                  ? 'var(--success)'
                  : tab.connecting
                    ? 'var(--warning)'
                    : 'var(--text-dim)'
              }}
            />
            <span className="title">{title}</span>
            <button
              className="close"
              onClick={(e) => {
                e.stopPropagation()
                void closeTab(tab.id)
              }}
              title={t('menu.closeTab')}
            >
              ×
            </button>
          </div>
        )
      })}
      <button
        className="add ghost"
        onClick={() => void newTab()}
        title={`${t('menu.newTab')} (Ctrl+T)`}
      >
        +
      </button>
    </div>
  )
}