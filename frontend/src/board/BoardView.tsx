import * as L from "lonna"
import { ComponentChildren, VNode } from "preact"
import {
    AccessLevel,
    Board,
    Connection,
    CrdtEnabled,
    findConnection,
    findItem,
    getConnection,
    Id,
    Image,
    Item,
    ItemLocks,
    newNote,
    Note,
    Video,
} from "../../../common/src/domain"
import * as G from "../../../common/src/geometry"
import { emptySet } from "../../../common/src/sets"
import { isFirefox } from "../components/browser"
import { memo, useElementRef, useListItems, useOnce, useProperty, useScope } from "../components/hooks"
import { ModalContainer } from "../components/ModalContainer"
import { onClickOutside } from "../components/onClickOutside"
import { AssetStore } from "../store/asset-store"
import { isNotNull } from "../../../common/src/isNotNull"
import { BoardStore, Dispatch } from "../store/board-store"
import { CursorsStore } from "../store/cursors-store"
import { UserSessionState } from "../store/user-session-store"
import { BoardCoordinateHelper, boardCoordinateHelper } from "./board-coordinates"
import { boardDragHandler } from "./board-drag"
import {
    BoardFocus,
    getSelectedConnectionIds,
    getSelectedItem,
    getSelectedItemIds,
    getSelectedItems,
    noFocus,
} from "./board-focus"
import { BoardZoom, boardScrollAndZoomHandler } from "./board-scroll-and-zoom"
import { ConnectionsView } from "./ConnectionsView"
import { ContextMenuView } from "./contextmenu/ContextMenuView"
import { CursorsView } from "./CursorsView"
import { BoardViewHeader } from "./header/BoardViewHeader"
import { imageDropHandler, imageUploadHandler } from "./image-upload"
import { ImageView } from "./ImageView"
import { startConnecting } from "./item-connect"
import { itemCreateHandler } from "./item-create"
import { cutCopyPasteHandler } from "./item-cut-copy-paste"
import { itemDeleteHandler } from "./item-delete"
import { itemDuplicateHandler } from "./item-duplicate"
import { itemHideContentsHandler } from "./item-hide-contents"
import { itemMoveWithArrowKeysHandler } from "./item-move-with-arrow-keys"
import { itemSelectAllHandler } from "./item-select-all"
import { withCurrentContainer } from "./item-setcontainer"
import { itemUndoHandler } from "./item-undo-redo"
import { ItemView } from "./ItemView"
import { installKeyboardShortcut, plainKey } from "./keyboard-shortcuts"
import { RectangularDragSelection } from "./RectangularDragSelection"
import { SelectionBorder } from "./SelectionBorder"
import { synchronizeFocusWithServer } from "./synchronize-focus-with-server"
import { ToolController } from "./tool-selection"
import { BoardToolLayer } from "./toolbars/BoardToolLayer"
import { VideoView } from "./VideoView"
import { installZoomKeyboardShortcuts } from "./zoom-shortcuts"
import styles from "./BoardView.module.css"

const emptyNote = newNote("")

export const BoardView = ({
    boardId,
    cursors,
    boardStore,
    sessionState,
    assets,
    dispatch,
}: {
    boardId: string
    cursors: CursorsStore
    boardStore: BoardStore
    sessionState: L.Property<UserSessionState>
    assets: AssetStore
    dispatch: Dispatch
}) => {
    const scope = useScope()
    const view = useOnce(() => {
        const boardState = boardStore.state
        const board = L.view(boardState, "board").pipe(L.filter(isNotNull, scope))
        // The board's CRDT document imports the text of new items from their add events, so it must
        // exist before the first item is added, not only once a text editor renders.
        L.view(board, (b) => (b.crdt === CrdtEnabled ? b.id : null))
            .applyScope(scope)
            .forEach((crdtBoardId) => {
                if (crdtBoardId) boardStore.crdtStore.getBoardCrdt(crdtBoardId)
            })
        const accessLevel = L.view(boardState, "accessLevel")
        const locks = L.view(boardState, (s) => s.locks)
        const sessionId = L.view(sessionState, (s) => s.sessionId)
        const sessions = L.view(boardState, (s) => s.users)
        const zoom = L.atom({ zoom: 1, quickZoom: 1 })

        const containerElement = L.atom<HTMLElement | null>(null)
        const scrollElement = L.atom<HTMLElement | null>(null)
        const boardElement = L.atom<HTMLElement | null>(null)
        const latestNoteId = L.atom<Id | null>(null)
        const latestNote = L.view(latestNoteId, board, (id, b) => {
            const note = id ? findItem(b)(id) : null
            return (note as Note) || emptyNote
        })
        const latestConnectionId = L.atom<Id | null>(null)
        const latestConnection = L.view(latestConnectionId, board, (id, b) => {
            return id ? findConnection(b)(id) : null
        })
        const focus = synchronizeFocusWithServer(scope, board, locks, sessionId, dispatch)
        const coordinateHelper = boardCoordinateHelper(scope, containerElement, scrollElement, boardElement, zoom)
        const toolController = ToolController()
        const tool = toolController.tool

        let previousFocus: BoardFocus | null = null
        focus.pipe(L.applyScope(scope)).forEach((f) => {
            const previousIDs = previousFocus && getSelectedItemIds(previousFocus)
            const itemIds = [...getSelectedItemIds(f)].filter((id) => !previousIDs || !previousIDs.has(id))
            previousFocus = f
            if (itemIds.length > 0) {
                dispatch({ action: "item.front", boardId: board.get().id, itemIds })
                const item = getSelectedItem(board.get())(f)
                if (item && item.type === "note") {
                    latestNoteId.set(item.id)
                }
            }
            const connectionId = [...getSelectedConnectionIds(f)][0]
            if (connectionId && getConnection(board.get())(connectionId)?.action === "connect") {
                latestConnectionId.set(connectionId)
            }
        })

        tool.pipe(L.changes, L.applyScope(scope)).forEach((tool) => {
            if (tool !== "note" && tool !== "container" && tool !== "text" && focus.get().status === "adding") {
                focus.set(noFocus)
            }
        })

        const itemsList = L.view(L.view(board, "items"), Object.values)

        function onURL(assetId: string, url: string) {
            itemsList.get().forEach((i) => {
                if ((i.type === "image" || i.type === "video") && i.assetId === assetId && i.src !== url) {
                    dispatch({ action: "item.update", boardId, items: [{ id: i.id, src: url }] })
                }
            })
        }
        const uploadImageFile = imageUploadHandler(assets, coordinateHelper, onAdd, onURL)

        scope.subscribe(() =>
            cutCopyPasteHandler(board, boardStore.crdtStore, focus, coordinateHelper, dispatch, uploadImageFile),
        )

        const zoomControls = boardScrollAndZoomHandler(
            scope,
            board,
            boardElement,
            scrollElement,
            zoom,
            coordinateHelper,
            toolController,
        )
        const { viewRect } = zoomControls

        boardStore.eventsFromServer.pipe(L.applyScope(scope)).forEach((e) => {
            if (e.action === "user.bringAllToMe") {
                console.log(`Following user ${e.nickname}`, e)
                viewRect.set(e.viewRect)
            }
        })

        imageDropHandler(boardElement, assets, focus, uploadImageFile)
        itemCreateHandler(scope, board, focus, latestNote, boardElement, onAdd)
        itemDeleteHandler(scope, boardId, dispatch, focus)
        itemDuplicateHandler(scope, board, boardStore.crdtStore, dispatch, focus)
        itemHideContentsHandler(scope, board, focus, dispatch)
        itemMoveWithArrowKeysHandler(scope, board, dispatch, focus)
        itemUndoHandler(scope, dispatch)
        itemSelectAllHandler(scope, board, focus)
        installZoomKeyboardShortcuts(scope, zoomControls)
        installKeyboardShortcut(
            scope,
            (e) => e.key === "Escape",
            () => {
                toolController.useDefaultTool()
                focus.set(noFocus)
            },
        )
        installKeyboardShortcut(scope, plainKey("c"), () => toolController.tool.set("connect"))
        installKeyboardShortcut(scope, plainKey("l"), () => toolController.tool.set("line"))
        L.fromEvent<MouseEvent>(window, "click")
            .pipe(L.applyScope(scope))
            .forEach((event) => {
                if (!boardElement.get()?.contains(event.target as Node)) {
                    // Click outside => reset selection
                    focus.set(noFocus)
                }
            })

        onClickOutside(scope, boardElement, () => {
            focus.set(noFocus)
        })

        function onClick(e: UIEvent) {
            const f = focus.get()
            if (f.status === "connection-adding") {
                toolController.useDefaultTool()
            } else if (f.status === "adding") {
                onAdd(f.item)
            } else {
                if (e.target === boardElement.get()) {
                    if (tool.get() === "connect") {
                        startConnecting(
                            board,
                            coordinateHelper,
                            latestConnection,
                            dispatch,
                            toolController,
                            focus,
                            coordinateHelper.currentBoardCoordinates.get(),
                        )
                    } else {
                        focus.set(noFocus)
                    }
                }
            }
        }

        function onAdd(item: Item) {
            toolController.useDefaultTool()
            const point = coordinateHelper.currentBoardCoordinates.get()
            const { x, y } =
                item.type !== "container" ? G.add(point, { x: -item.width / 2, y: -item.height / 2 }) : point
            item = withCurrentContainer({ ...item, x, y }, board.get())

            dispatch({ action: "item.add", boardId, items: [item], connections: [] })

            if (item.type === "note" || item.type === "text") {
                focus.set({ status: "editing", itemId: item.id })
            } else {
                focus.set({ status: "selected", itemIds: new Set([item.id]), connectionIds: emptySet() })
            }
        }

        coordinateHelper.currentBoardCoordinates.pipe(L.throttle(30, scope)).forEach((position) => {
            dispatch({ action: "cursor.move", position, boardId })
        })

        const { selectionRect } = boardDragHandler({
            scope,
            board,
            boardElem: boardElement,
            coordinateHelper,
            latestConnection,
            focus,
            toolController,
            dispatch,
        })

        L.interval(100, null, scope).forEach(() => {
            if (window.scrollY !== 0 || window.scrollX !== 0) {
                if (focus.get().status !== "editing") {
                    // Reset scroll position when not editing. At least iOS seems to need this. It's vital that our scroll pos stays at origin.
                    window.scrollTo(0, 0)
                }
            }
        })

        return {
            board,
            accessLevel,
            locks,
            sessionId,
            sessions,
            zoom,
            containerElement,
            scrollElement,
            boardElement,
            latestNote,
            latestConnection,
            focus,
            coordinateHelper,
            toolController,
            zoomControls,
            onClick,
            onAdd,
            selectionRect,
            boardAccessStatus: L.view(boardState, (s) => s.status),
            usersOnBoard: L.view(boardState, "users"),
            online: L.view(boardState, (s) => s.status === "online"),
            notEditing: L.view(focus, (f) => f.status !== "editing"),
            selectedItems: L.view(board, focus, (b, f) => getSelectedItems(b)(f)),
            modalContent: L.atom<VNode | null>(null),
        }
    })
    const { board, accessLevel, focus, coordinateHelper, toolController, zoomControls, latestConnection } = view
    const status = useProperty(view.boardAccessStatus)
    const tool = useProperty(toolController.tool)
    const notEditing = useProperty(view.notEditing)
    const containerRef = useElementRef(view.containerElement)
    const scrollRef = useElementRef(view.scrollElement)
    const boardRef = useElementRef(view.boardElement)

    const itemProps: BoardItemProps = {
        board,
        accessLevel,
        locks: view.locks,
        sessionId: view.sessionId,
        focus,
        coordinateHelper,
        latestConnection,
        dispatch,
        toolController,
        boardStore,
        assets,
    }

    return (
        <div className={styles.container} data-status={status}>
            <ModalContainer content={view.modalContent} />
            <BoardViewHeader
                {...{
                    board,
                    usersOnBoard: view.usersOnBoard,
                    sessionState,
                    dispatch,
                    accessLevel,
                    modalContent: view.modalContent,
                    eventsFromServer: boardStore.eventsFromServer,
                    viewRect: zoomControls.viewRect,
                    online: view.online,
                }}
            />
            <div className={styles.contentContainer} ref={containerRef}>
                <div className={styles.scrollContainer} data-test="scroll-container" ref={scrollRef}>
                    <ZoomedBorderContainer board={board} zoom={view.zoom}>
                        <div
                            className={styles.board}
                            data-test="board"
                            data-tool={tool}
                            draggable={isFirefox ? notEditing : true}
                            ref={boardRef}
                            onClick={view.onClick}
                            onTouchEnd={view.onClick}
                        >
                            <BoardItems {...itemProps} />
                            {tool !== "connect" && (
                                <SelectionBorders
                                    {...{ board, selectedItems: view.selectedItems, coordinateHelper, focus, dispatch }}
                                />
                            )}
                            <RectangularDragSelection rect={view.selectionRect} />
                            <CursorsView {...{ cursors, sessions: view.sessions, viewRect: zoomControls.viewRect }} />
                            <ContextMenuView {...{ dispatch, board, focus, viewRect: zoomControls.viewRect }} />
                            <ConnectionsView {...{ board, zoom: view.zoom, dispatch, focus, coordinateHelper }} />
                        </div>
                    </ZoomedBorderContainer>
                </div>
                <BoardToolLayer
                    {...{
                        board,
                        accessLevel,
                        boardStore,
                        containerElement: view.containerElement,
                        coordinateHelper,
                        dispatch,
                        focus,
                        latestNote: view.latestNote,
                        onAdd: view.onAdd,
                        toolController,
                        sessionState,
                        ...zoomControls,
                    }}
                />
            </div>
        </div>
    )
}

/**
 * Zooming code reads the board's layout right after changing the zoom, so the zoom is applied to
 * the element directly when it changes, instead of when Preact renders.
 */
const ZoomedBorderContainer = ({
    board,
    zoom,
    children,
}: {
    board: L.Property<Board>
    zoom: L.Property<BoardZoom>
    children: ComponentChildren
}) => {
    const scope = useScope()
    const ref = useOnce(() => (element: HTMLElement | null) => {
        if (!element) return
        L.combine(board, zoom, (b, z) => ({ b, z }))
            .pipe(L.applyScope(scope))
            .forEach(({ b, z }) => {
                const percentTranslate = ((z.quickZoom - 1) / 2) * 100
                Object.assign(element.style, {
                    width: b.width + "em",
                    height: b.height + "em",
                    fontSize: z.zoom + "em",
                    transform: `translate(${percentTranslate}%, ${percentTranslate}%) scale(${z.quickZoom})`,
                    willChange: "transform, fontSize",
                })
            })
    })
    return (
        <div className={styles.borderContainer} ref={ref}>
            {children}
        </div>
    )
}

type BoardItemProps = {
    board: L.Property<Board>
    accessLevel: L.Property<AccessLevel>
    locks: L.Property<ItemLocks>
    sessionId: L.Property<string | null>
    focus: L.Atom<BoardFocus>
    coordinateHelper: BoardCoordinateHelper
    latestConnection: L.Property<Connection | null>
    dispatch: Dispatch
    toolController: ToolController
    boardStore: BoardStore
    assets: AssetStore
}

const BoardItems = (props: BoardItemProps) => {
    const items = useOnce(() =>
        L.view(L.view(props.board, "items"), Object.values, (items) => items.filter((i) => !i.hidden)),
    )
    return (
        <>
            {useListItems(items, (i) => i.id).map(([id, item]) => (
                <BoardItem key={id} {...props} id={id} item={item} />
            ))}
        </>
    )
}

const BoardItem = memo(
    ({ id, item, locks, sessionId, assets, ...props }: BoardItemProps & { id: string; item: L.Property<Item> }) => {
        const { isLocked, type } = useOnce(() => ({
            isLocked: L.view(locks, sessionId, (locks, sessionId) => !!locks[id] && locks[id] !== sessionId),
            type: L.view(item, "type"),
        }))
        const t = useProperty(type)
        switch (t) {
            case "container":
            case "text":
            case "note":
                return (
                    <ItemView
                        {...{
                            ...props,
                            id,
                            type: t,
                            item: item as L.Property<Note>,
                            isLocked,
                        }}
                    />
                )
            case "image":
                return <ImageView {...{ ...props, id, image: item as L.Property<Image>, assets, isLocked }} />
            case "video":
                return <VideoView {...{ ...props, id, video: item as L.Property<Video>, assets, isLocked }} />
            default:
                throw Error("Unsupported item: " + t)
        }
    },
)

const SelectionBorders = ({
    selectedItems,
    ...borderProps
}: {
    selectedItems: L.Property<Item[]>
    board: L.Property<Board>
    coordinateHelper: BoardCoordinateHelper
    focus: L.Atom<BoardFocus>
    dispatch: Dispatch
}) => {
    return (
        <>
            {useListItems(selectedItems, (i) => i.id).map(([id]) => (
                <SelectionBorder key={id} id={id} {...borderProps} />
            ))}
        </>
    )
}
