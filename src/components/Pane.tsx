import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {paneKeymap, type PaneCommand} from '@/keybindings'
import {api} from '@/lib/api'
import {createDropHighlighter, resolveDropTarget, type DropAcceptor} from '@/lib/dropTarget'
import {
  filterEntries,
  isDirLike,
  isLink,
  PARENT_CURSOR,
  sortEntries,
  type Entry,
  type SortKey
} from '@/lib/entries'
import {parentDir} from '@/lib/format'
import {isTextInput, type CommandHandlers} from '@/lib/keymap'
import {
  copyUrls,
  createFile,
  createFolder,
  deleteEntries,
  goHistory,
  goToTarget,
  goUp,
  moveEntries,
  navigate,
  openEntry,
  refresh,
  renameEntry,
  selectedEntries,
  transferEntries,
  viewEdit
} from '@/state/actions'
import {copyEntries, pasteEntries} from '@/state/clipboard'
import {dragOutEntries} from '@/state/dragOut'
import {useStore, useT, type ColumnWidths, type PaneSide} from '@/state/store'
import {ContextMenu, type MenuItem, type MenuState} from './ContextMenu'
import {beginEntryDrag, FileList} from './FileList'
import {ArrowIcon, RefreshIcon} from './Icons'

const PAGE_SIZE = 20

interface Props {
  tabId: string,
  side: PaneSide,
  style?: React.CSSProperties
}

export function Pane({tabId, side, style}: Props) {
  const t = useT()
  const tab = useStore((s) => s.tabs.find((x) => x.id === tabId))
  const focused = useStore((s) => s.focusedPane === side)
  const setFocusedPane = useStore((s) => s.setFocusedPane)
  const updatePane = useStore((s) => s.updatePane)
  const openDialog = useStore((s) => s.openDialog)
  const [address, setAddress] = useState('')
  const [menu, setMenu] = useState<MenuState | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pane = tab?.[side]

  useEffect(() => {
    const current = document.activeElement

    if (focused && (!current || current === document.body)) {
      containerRef.current?.focus()
    }
  }, [focused])

  useEffect(() => {
    setAddress(pane?.path ?? '')
  }, [pane?.path])

  const visible = useMemo(() => {
    if (!pane) {
      return []
    }

    return sortEntries(filterEntries(pane.entries, pane.filter), pane.sort)
  }, [pane?.entries, pane?.filter, pane?.sort])

  const isRemote = side === 'remote'
  const connected = isRemote ? Boolean(tab?.sessionId) : true

  const select = useCallback(
    (selected: string[], cursor: string | null) => updatePane(tabId, side, {selected, cursor}),
    [tabId, side, updatePane]
  )

  const currentSelection = () => (tab ? selectedEntries(tab, side) : [])

  const promptName = (
    title: string,
    initial: string,
    onSubmit: (value: string) => void | Promise<void>,
    selectStem = false
  ) => openDialog({kind: 'input', title, label: t('dialog.name'), initial, selectStem, onSubmit})

  const actions = {
    transfer: (entries: Entry[]) => transferEntries(tabId, side, entries),
    enqueue: (entries: Entry[]) => transferEntries(tabId, side, entries, {startPaused: true}),
    newFolder: (enter: boolean) =>
      promptName(t('dialog.newFolder'), '', (name) => createFolder(tabId, side, name, enter)),
    newFile: () => promptName(t('dialog.newFile'), '', (name) => createFile(tabId, side, name)),
    rename: (entry: Entry) =>
      promptName(
        t('dialog.rename'),
        entry.name,
        (name) => renameEntry(tabId, side, entry, name),
        true
      ),
    remove: (entries: Entry[]) => deleteEntries(tabId, side, entries),
    refresh: () => refresh(tabId, side),
    copy: (entries: Entry[]) => copyEntries(tabId, side, entries),
    paste: () => pasteEntries(tabId, side)
  }

  const pasteItem = (): MenuItem => ({
    label: t('ctx.paste'),
    shortcut: paneKeymap.label('paste'),
    onClick: () => void actions.paste(),
    disabled: !connected
  })

  const buildMenu = (entry: Entry | null): MenuItem[] => {
    const selection = entry
      ? pane?.selected.includes(entry.path)
        ? currentSelection()
        : [entry]
      : []

    const single = selection.length === 1 ? selection[0] : null
    const anyDir = selection.some(isDirLike)
    const transferLabel = isRemote ? t('ctx.download') : t('ctx.upload')

    if (!entry) {
      return [
        {
          label: t('ctx.newFolder'),
          shortcut: paneKeymap.label('newFolder'),
          onClick: () => actions.newFolder(false),
          disabled: !connected
        },
        {
          label: t('ctx.newFolderEnter'),
          onClick: () => actions.newFolder(true),
          disabled: !connected
        },
        {label: t('ctx.newFile'), onClick: () => actions.newFile(), disabled: !connected},
        {separator: true},
        pasteItem(),
        {
          label: t('ctx.refresh'),
          shortcut: paneKeymap.label('refresh'),
          onClick: actions.refresh,
          disabled: !connected
        },
        {separator: true},
        {
          label: t('menu.selectAll'),
          shortcut: paneKeymap.label('selectAll'),
          onClick: () =>
            select(
              visible.map((e) => e.path),
              pane?.cursor ?? null
            )
        }
      ]
    }

    return [
      {
        label: transferLabel,
        shortcut: paneKeymap.label('transfer'),
        onClick: () => actions.transfer(selection),
        disabled: !tab?.sessionId
      },
      {
        label: t('ctx.addToQueue'),
        onClick: () => actions.enqueue(selection),
        disabled: !tab?.sessionId
      },
      {separator: true},
      {
        label: t('ctx.copy'),
        shortcut: paneKeymap.label('copy'),
        onClick: () => void actions.copy(selection)
      },
      pasteItem(),
      {separator: true},
      {
        label: isRemote ? t('ctx.viewEdit') : t('ctx.open'),
        shortcut: paneKeymap.label('viewEdit'),
        disabled: !single || anyDir,
        onClick: () => single && viewEdit(tabId, side, single)
      },
      {
        label: t('ctx.enter'),
        hidden: !single || !isDirLike(single),
        onClick: () => single && openEntry(tabId, side, single)
      },
      {
        label: t('ctx.goToTarget'),
        hidden: !single || !isLink(single),
        onClick: () => single && goToTarget(tabId, side, single)
      },
      {separator: true},
      {
        label: t('ctx.newFolder'),
        shortcut: paneKeymap.label('newFolder'),
        onClick: () => actions.newFolder(false)
      },
      {label: t('ctx.newFolderEnter'), onClick: () => actions.newFolder(true)},
      {label: t('ctx.newFile'), onClick: () => actions.newFile()},
      {label: t('ctx.refresh'), shortcut: paneKeymap.label('refresh'), onClick: actions.refresh},
      {separator: true},
      {
        label: t('ctx.delete'),
        shortcut: paneKeymap.label('delete'),
        danger: true,
        onClick: () => actions.remove(selection)
      },
      {
        label: t('ctx.rename'),
        shortcut: paneKeymap.label('rename'),
        disabled: !single,
        onClick: () => single && actions.rename(single)
      },
      {separator: true},
      {
        label: isRemote ? t('ctx.copyUrl') : t('ctx.copyPath'),
        onClick: () => tab && copyUrls(tab, side, selection)
      },
      {
        label: t('ctx.openInExplorer'),
        hidden: isRemote,
        onClick: () => pane && api.openPath(pane.path)
      },
      {
        label: t('ctx.permissions'),
        hidden: !isRemote,
        onClick: () => openDialog({kind: 'permissions', tabId, entries: selection})
      }
    ]
  }

  const commandHandlers = (): CommandHandlers<PaneCommand> => {
    const hasParent = pane ? parentDir(side, pane.path) !== null : false
    const atParent = hasParent && pane?.cursor === PARENT_CURSOR
    const index =
      pane?.cursor && !atParent ? visible.findIndex((e) => e.path === pane.cursor) : -1

    const last = visible.length - 1
    const selection = currentSelection()
    const single = selection.length === 1 ? selection[0] : null
    const moveCursor = (next: number, extend: boolean) => {
      if (!pane) {
        return
      }

      if (next < 0 && hasParent && !extend) {
        select([], PARENT_CURSOR)

        return
      }

      const entry = visible[Math.max(0, Math.min(last, next))]

      if (!entry) {
        return
      }

      select(
        extend ? Array.from(new Set([...pane.selected, entry.path])) : [entry.path],
        entry.path
      )
    }

    return {
      cursorDown: () => moveCursor(index + 1, false),
      cursorUp: () => moveCursor(index - 1, false),
      cursorFirst: () => moveCursor(0, false),
      cursorLast: () => moveCursor(last, false),
      cursorPageDown: () => moveCursor(index + PAGE_SIZE, false),
      cursorPageUp: () => moveCursor(index - PAGE_SIZE, false),
      selectDown: () => moveCursor(index + 1, true),
      selectUp: () => moveCursor(index - 1, true),
      selectToFirst: () => moveCursor(0, true),
      selectToLast: () => moveCursor(last, true),
      selectPageDown: () => moveCursor(index + PAGE_SIZE, true),
      selectPageUp: () => moveCursor(index - PAGE_SIZE, true),
      open: () => {
        if (atParent) {
          return goUp(tabId, side)
        }

        return index >= 0 && openEntry(tabId, side, visible[index])
      },
      goUp: () => goUp(tabId, side),
      delete: () => selection.length > 0 && actions.remove(selection),
      rename: () => single && actions.rename(single),
      viewEdit: () => single && !isDirLike(single) && viewEdit(tabId, side, single),
      transfer: () => selection.length > 0 && actions.transfer(selection),
      newFolder: () => actions.newFolder(false),
      selectAll: () =>
        select(
          visible.map((e) => e.path),
          pane?.cursor ?? null
        ),
      copy: () => selection.length > 0 && actions.copy(selection),
      paste: () => connected && actions.paste(),
      refresh: () => actions.refresh(),
      historyBack: () => goHistory(tabId, side, -1),
      historyForward: () => goHistory(tabId, side, 1)
    }
  }

  const activatesButton = (event: React.KeyboardEvent) =>
    event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' ')

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!pane || !tab || activatesButton(event)) {
      return
    }

    paneKeymap.dispatch(event, commandHandlers(), {inInput: isTextInput(event.target)})
  }

  const onDragEntries = (event: React.MouseEvent, entries: Entry[]) => {
    const label = entries.length === 1 ? entries[0].name : t('status.items', {n: entries.length})
    const highlight = createDropHighlighter()
    const dragged = new Set(entries.map((entry) => entry.path))
    const acceptsDrop: DropAcceptor = (pane, folderRow) => {
      if (pane.dataset.tab !== tabId) {
        return false
      }

      if (pane.dataset.side !== side) {
        return true
      }

      return folderRow !== null && !dragged.has(folderRow.dataset.path ?? '')
    }
    beginEntryDrag(
      event,
      label,
      (target) => {
        highlight.clear()
        const drop = resolveDropTarget(target)

        if (!drop || drop.tabId !== tabId) {
          return
        }

        if (drop.side !== side) {
          void transferEntries(tabId, side, entries, {destDir: drop.destDir})
        } else if (drop.destDir && !dragged.has(drop.destDir)) {
          void moveEntries(tabId, side, entries, drop.destDir)
        }
      },
      (target) => highlight.update(target, acceptsDrop),
      () => {
        highlight.clear()
        void dragOutEntries(tabId, side, entries)
      }
    )
  }

  if (!tab || !pane) {
    return null
  }

  return (
    <div
      ref={containerRef}
      className={`pane${focused ? ' focused' : ''}`}
      style={style}
      data-side={side}
      data-tab={tabId}
      tabIndex={0}
      onFocus={() => setFocusedPane(side)}
      onMouseDown={() => setFocusedPane(side)}
      onKeyDown={onKeyDown}
    >
      <div className="pane-header">
        <div className="row">
          <span className="label">{isRemote ? t('pane.remote') : t('pane.local')}</span>
          {isRemote && tab.site && (
            <span className="site-name" title={`${tab.site.host}:${tab.site.port}`}>
              {tab.site.name || tab.site.host}
            </span>
          )}
        </div>
        <div className="row">
          <button
            className="icon ghost"
            title={t('pane.back')}
            disabled={pane.historyIndex <= 0}
            onClick={() => goHistory(tabId, side, -1)}
          >
            <ArrowIcon direction="left" />
          </button>
          <button
            className="icon ghost"
            title={t('pane.forward')}
            disabled={pane.historyIndex >= pane.history.length - 1}
            onClick={() => goHistory(tabId, side, 1)}
          >
            <ArrowIcon direction="right" />
          </button>
          <button
            className="icon ghost"
            title={t('pane.up')}
            disabled={!connected}
            onClick={() => goUp(tabId, side)}
          >
            <ArrowIcon direction="up" />
          </button>
          <button
            className="icon ghost"
            title={t('ctx.refresh')}
            disabled={!connected}
            onClick={actions.refresh}
          >
            <RefreshIcon />
          </button>
          <input
            className="address"
            type="text"
            value={address}
            disabled={!connected}
            spellCheck={false}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void navigate(tabId, side, address)
                containerRef.current?.focus()
              } else if (e.key === 'Escape') {
                setAddress(pane.path)
                containerRef.current?.focus()
              }
            }}
          />
          <input
            className="filter"
            type="text"
            placeholder={t('pane.filter')}
            value={pane.filter}
            disabled={!connected}
            onChange={(e) => updatePane(tabId, side, {filter: e.target.value})}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                updatePane(tabId, side, {filter: ''})
                containerRef.current?.focus()
              }
            }}
          />
        </div>
      </div>
      <FileList
        tabId={tabId}
        side={side}
        entries={visible}
        selected={pane.selected}
        cursor={pane.cursor}
        sort={pane.sort}
        columns={pane.columns}
        loading={pane.loading || Boolean(tab.connecting && isRemote)}
        error={pane.error}
        emptyText={
          !connected
            ? t('pane.notConnected')
            : pane.path === '' && !isRemote
              ? t('pane.drives')
              : t('pane.empty')
        }
        emptyAction={
          !connected
            ? {label: t('pane.openSiteManager'), onClick: () => openDialog({kind: 'siteManager'})}
            : undefined
        }
        showPermissions={isRemote}
        parentPath={parentDir(side, pane.path)}
        onOpen={(entry) => void openEntry(tabId, side, entry)}
        onOpenParent={() => void goUp(tabId, side)}
        onSelect={select}
        onSort={(key: SortKey) =>
          updatePane(tabId, side, (p) => ({
            sort: {
              key,
              direction: p.sort.key === key && p.sort.direction === 'asc' ? 'desc' : 'asc'
            }
          }))
        }
        onResize={(column: keyof ColumnWidths, width: number) =>
          updatePane(tabId, side, (p) => ({columns: {...p.columns, [column]: width}}))
        }
        onContextMenu={(event, entry) =>
          setMenu({
            x: event.clientX,
            y: event.clientY,
            items: buildMenu(entry)
          })
        }
        onDragEntries={onDragEntries}
      />
      {menu && (
        <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />
      )}
    </div>
  )
}