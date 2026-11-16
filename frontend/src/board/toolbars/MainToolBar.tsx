import * as L from "lonna"
import { Board, Item, Note } from "../../../../common/src/domain"
import * as G from "../../../../common/src/geometry"
import { cx } from "../../components/cx"
import { useElementRef, useOnce, useProperty } from "../../components/hooks"
import { RedoIcon, UndoIcon } from "../../components/Icons"
import { BoardStore } from "../../store/board-store"
import { CRDTStore } from "../../store/crdt-store"
import { Dispatch } from "../../store/server-connection"
import { BoardCoordinateHelper } from "../board-coordinates"
import { BoardFocus, getSelectedConnectionIds, getSelectedItemIds } from "../board-focus"
import { dispatchDeletion } from "../item-delete"
import { DND_GHOST_HIDING_IMAGE } from "../item-drag"
import { dispatchDuplication } from "../item-duplicate"
import { localStorageAtom } from "../local-storage-atom"
import { ToolController } from "../tool-selection"
import { PaletteView } from "./PaletteView"
import { ToolSelector } from "./ToolSelector"
import toolbar from "./toolbar.module.css"
import styles from "./MainToolBar.module.css"

type ToolbarPosition = { x?: number; y?: number; orientation: "vertical" | "horizontal" }

export const MainToolBar = ({
    coordinateHelper,
    latestNote,
    containerElement,
    onAdd,
    toolController,
    focus,
    dispatch,
    board,
    onTouchMoveStart,
    boardStore,
    enabled,
}: {
    coordinateHelper: BoardCoordinateHelper
    latestNote: L.Property<Note>
    containerElement: L.Atom<HTMLElement | null>
    onAdd: (i: Item) => void
    toolController: ToolController
    focus: L.Atom<BoardFocus>
    dispatch: Dispatch
    board: L.Property<Board>
    onTouchMoveStart: () => void
    boardStore: BoardStore
    enabled: boolean
}) => {
    const { toolbarPosition, toolbarEl, onDrag, onDragOver, onDragStart, onDragEnd } = useOnce(() => {
        const toolbarPosition = localStorageAtom<ToolbarPosition>("toolbarPosition", { orientation: "horizontal" })
        const toolbarEl = L.atom<HTMLElement | null>(null)
        let cursorPosAtStart: G.Coordinates | null = null
        let elementStartPos: G.Rect | null = null
        const onDrag = (e: DragEvent) => {
            const container = containerElement.get()
            if (!cursorPosAtStart || !elementStartPos || !container) return
            e.preventDefault()
            const cursorCurrentPos = coordinateHelper.currentPageCoordinates.get()

            const diff = G.subtract(cursorCurrentPos, cursorPosAtStart)

            const minY = 70
            const minX = 16
            const boardRect = container.getBoundingClientRect()
            const boardViewCenter = boardRect.x + boardRect.width / 2
            const toolbarCenter = elementStartPos.x + diff.x + elementStartPos.width / 2
            const centerDiff = Math.abs(toolbarCenter - boardViewCenter)

            const newPos = {
                x: Math.max(elementStartPos.x + diff.x, minX),
                y: Math.max(elementStartPos.y + diff.y, minY),
            }

            if (newPos.y === minY && centerDiff < 40) {
                // If on top, fix to center default location
                toolbarPosition.set({ orientation: "horizontal" })
            } else {
                toolbarPosition.set({ ...newPos, orientation: newPos.x < 100 ? "vertical" : "horizontal" })
            }
        }
        const onDragOver = (e: DragEvent) => {
            e.preventDefault()
            // We need to contribute to currentPageCoordinates, otherwise they won't be updated when dragging over the menubar itself
            coordinateHelper.currentPageCoordinates.set({ x: e.clientX, y: e.clientY })
        }
        const onDragStart = (e: DragEvent) => {
            const toolbar = toolbarEl.get()
            if (!toolbar || e.target !== toolbar) return // drag started on a palette item
            cursorPosAtStart = { x: e.clientX, y: e.clientY }
            e.dataTransfer?.setDragImage(DND_GHOST_HIDING_IMAGE, 0, 0)
            elementStartPos = toolbar.getBoundingClientRect()
        }
        const onDragEnd = () => {
            cursorPosAtStart = null
        }
        return { toolbarPosition, toolbarEl, onDrag, onDragOver, onDragStart, onDragEnd }
    })
    const position = useProperty(toolbarPosition)
    const toolbarRef = useElementRef(toolbarEl)

    const onTouchMove = (e: TouchEvent) => {
        e.preventDefault()
        onTouchMoveStart()
    }
    const onTouchStart = (e: TouchEvent) => {
        e.preventDefault()
    }

    return (
        <div
            className={cx(
                toolbar.toolbar,
                styles.toolbar,
                position.orientation === "vertical" ? styles.vertical : styles.horizontal,
                !enabled && styles.disabled,
            )}
            style={{
                top: position.y || undefined,
                left: position.x || undefined,
                transform: position.x !== undefined ? "none" : undefined,
            }}
            ref={toolbarRef}
            draggable={true}
            onDragOver={onDragOver}
            onDrag={onDrag}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onTouchMove={onTouchMove}
            onTouchStart={onTouchStart}
        >
            <PaletteView {...{ latestNote, addItem: onAdd, focus, tool: toolController.tool, board }} />
            <ToolSelector {...{ toolController }} />
            <DeleteIcon {...{ focus, dispatch, board }} />
            <DuplicateIcon {...{ focus, dispatch, board, crdtStore: boardStore.crdtStore }} />
            <UndoToolIcon {...{ boardStore, dispatch }} />
            <RedoToolIcon {...{ boardStore, dispatch }} />
        </div>
    )
}

type UndoProps = {
    dispatch: Dispatch
    boardStore: BoardStore
}
const UndoToolIcon = ({ dispatch, boardStore }: UndoProps) => {
    const undo = () => dispatch({ action: "ui.undo" })
    return (
        <span className={cx(styles.tool, styles.undo)} title="Undo" onMouseDown={undo} onTouchStart={undo}>
            <span className={cx("icon", styles.toolIcon)}>
                <UndoIcon enabled={useProperty(boardStore.canUndo)} />
            </span>
            <span className={styles.toolLabel}>Undo</span>
        </span>
    )
}

const RedoToolIcon = ({ dispatch, boardStore }: UndoProps) => {
    const redo = () => dispatch({ action: "ui.redo" })
    return (
        <span className={cx(styles.tool, styles.redo)} title="Redo" onMouseDown={redo}>
            <span className={cx("icon", styles.toolIcon)}>
                <RedoIcon enabled={useProperty(boardStore.canRedo)} />
            </span>
            <span className={styles.toolLabel}>Redo</span>
        </span>
    )
}

type DeleteProps = {
    focus: L.Atom<BoardFocus>
    board: L.Property<Board>
    dispatch: Dispatch
}

function useAnythingSelected(focus: L.Property<BoardFocus>) {
    const f = useProperty(focus)
    return getSelectedConnectionIds(f).size > 0 || getSelectedItemIds(f).size > 0
}

const DeleteIcon = ({ focus, board, dispatch }: DeleteProps) => {
    const enabled = useAnythingSelected(focus)
    const deleteItem = () => dispatchDeletion(board.get().id, focus.get(), dispatch)
    return (
        <span
            className={styles.tool}
            title="Delete selected item(s)"
            onMouseDown={deleteItem}
            onTouchStart={deleteItem}
        >
            <span className={cx("icon", styles.toolIcon, !enabled && "disabled")}>
                <svg viewBox="0 0 24 24">
                    <path
                        fill="currentColor"
                        d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6M9,8V17H11V8H9M13,8V17H15V8H13Z"
                    />
                </svg>
            </span>
            <span className={styles.toolLabel}>Delete</span>
        </span>
    )
}

type DuplicateProps = {
    focus: L.Atom<BoardFocus>
    board: L.Property<Board>
    dispatch: Dispatch
    crdtStore: CRDTStore
}

const DuplicateIcon = ({ focus, board, dispatch, crdtStore }: DuplicateProps) => {
    const enabled = useAnythingSelected(focus)
    const duplicateItems = () => dispatchDuplication(focus, board.get(), dispatch, crdtStore)
    return (
        <span
            className={cx(styles.tool, styles.duplicate)}
            title="Clone selected item(s)"
            onMouseDown={duplicateItems}
            onTouchStart={duplicateItems}
        >
            <span className={cx("icon", styles.toolIcon, !enabled && "disabled")}>
                <svg viewBox="0 0 22 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <title>Make a copy</title>
                    <rect
                        x="6.56582"
                        y="5.86245"
                        width="14.0013"
                        height="14.0013"
                        rx="1.4"
                        fill="currentColor"
                        fill-opacity="0.1"
                        stroke="currentColor"
                        stroke-width="1.2"
                    />
                    <path
                        d="M3.6805 15.7398H3.18848C2.08391 15.7398 1.18848 14.8444 1.18848 13.7398V3.18433C1.18848 2.07976 2.08391 1.18433 3.18848 1.18433H13.8317C14.9363 1.18433 15.8317 2.07976 15.8317 3.18433V3.76324"
                        stroke="currentColor"
                        stroke-width="1.2"
                        stroke-linecap="round"
                    />
                </svg>
            </span>
            <span className={styles.toolLabel}>Clone</span>
        </span>
    )
}
