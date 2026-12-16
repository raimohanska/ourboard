import * as L from "lonna"
import { ComponentChildren, CSSProperties } from "preact"
import { AccessLevel, Board, canWrite, Item, Note } from "../../../../common/src/domain"
import { cx } from "../../components/cx"
import { useOnce, useProperty } from "../../components/hooks"
import { BoardStore, Dispatch } from "../../store/board-store"
import { UserSessionState } from "../../store/user-session-store"
import { BoardCoordinateHelper } from "../board-coordinates"
import { BoardFocus } from "../board-focus"
import { ZoomAndScrollControls } from "../board-scroll-and-zoom"
import { BoardViewMessage } from "../BoardViewMessage"
import { Tool, ToolController } from "../tool-selection"
import { IS_TOUCHSCREEN } from "../touchScreen"
import { BackToAllBoardsLink } from "./BackToAllBoardsLink"
import { MainToolBar } from "./MainToolBar"
import { MiniMapView } from "./MiniMapView"
import { UndoRedo } from "./UndoRedo"
import toolbar from "./toolbar.module.css"
import styles from "./BoardToolLayer.module.css"

export const BoardToolLayer = ({
    boardStore,
    coordinateHelper,
    latestNote,
    containerElement,
    sessionState,
    board,
    accessLevel,
    onAdd,
    toolController,
    dispatch,
    viewRect,
    increaseZoom,
    decreaseZoom,
    resetZoom,
    focus,
}: {
    boardStore: BoardStore
    coordinateHelper: BoardCoordinateHelper
    latestNote: L.Property<Note>
    containerElement: L.Atom<HTMLElement | null>
    sessionState: L.Property<UserSessionState>
    board: L.Property<Board>
    accessLevel: L.Property<AccessLevel>
    onAdd: (i: Item) => void
    toolController: ToolController
    dispatch: Dispatch
    focus: L.Atom<BoardFocus>
} & ZoomAndScrollControls) => {
    const { touchMoveStart, boardAccessStatus } = useOnce(() => ({
        touchMoveStart: L.bus<void>(),
        boardAccessStatus: L.view(boardStore.state, (s) => s.status),
    }))
    const status = useProperty(boardAccessStatus)
    const toolsEnabled = status === "online" || status === "offline"
    const writable = canWrite(useProperty(accessLevel))

    return (
        <div className={styles.layer}>
            <BoardViewMessage {...{ boardAccessStatus, sessionState }} />

            <div className={cx(toolbar.toolbar, styles.navigationToolbar)}>
                <BackToAllBoardsLink />
            </div>
            {writable && (
                <>
                    <MainToolBar
                        {...{
                            board,
                            containerElement,
                            coordinateHelper,
                            dispatch,
                            focus,
                            latestNote,
                            onAdd,
                            onTouchMoveStart: touchMoveStart.push,
                            toolController,
                            boardStore,
                            enabled: toolsEnabled,
                        }}
                    />
                    <div className={cx(toolbar.toolbar, styles.undoRedoToolbar, !toolsEnabled && styles.disabled)}>
                        <UndoRedo {...{ dispatch, boardStore }} />
                    </div>
                </>
            )}
            <MiniMapView
                board={board}
                viewRect={viewRect}
                increaseZoom={increaseZoom}
                decreaseZoom={decreaseZoom}
                resetZoom={resetZoom}
                zoomEnabled={toolsEnabled}
            />

            <AddingItemHint {...{ focus, coordinateHelper }} />
            <ConnectHint {...{ focus, tool: toolController.tool, coordinateHelper }} />
        </div>
    )
}

const AddingItemHint = ({
    focus,
    coordinateHelper,
}: {
    focus: L.Property<BoardFocus>
    coordinateHelper: BoardCoordinateHelper
}) => {
    const f = useProperty(focus)
    if (f.status !== "adding") return null
    if (IS_TOUCHSCREEN) {
        return (
            <span className={styles.toolInstruction}>
                {"Click on the board to place new item"}
                {f.element}
            </span>
        )
    }
    return (
        <FollowMouse coordinateHelper={coordinateHelper} offset={{ x: -20, y: -20 }} className={styles.addingItem}>
            {f.element}
        </FollowMouse>
    )
}

const ConnectHint = ({
    focus,
    tool,
    coordinateHelper,
}: {
    focus: L.Property<BoardFocus>
    tool: L.Property<Tool>
    coordinateHelper: BoardCoordinateHelper
}) => {
    const f = useProperty(focus)
    if (useProperty(tool) !== "connect") return null
    const text =
        f.status === "connection-adding"
            ? "Finish by clicking on target"
            : "Click on an item or location to make a connection"
    if (IS_TOUCHSCREEN) {
        return <span className={styles.toolInstruction}>{text}</span>
    }
    return (
        <FollowMouse
            coordinateHelper={coordinateHelper}
            offset={{ x: 0, y: 20 }}
            style={{ fontSize: "0.8rem", color: "#000000aa" }}
        >
            {text}
        </FollowMouse>
    )
}

/** Its own component, so that moving the mouse renders only this again. */
const FollowMouse = ({
    coordinateHelper,
    offset,
    className,
    style,
    children,
}: {
    coordinateHelper: BoardCoordinateHelper
    offset: { x: number; y: number }
    className?: string
    style?: CSSProperties
    children: ComponentChildren
}) => {
    const p = useProperty(coordinateHelper.currentBoardViewPortCoordinates)
    return (
        <span
            className={className}
            style={{
                position: "absolute",
                left: `${p.x + offset.x}px`,
                top: `${p.y + offset.y}px`,
                pointerEvents: "none",
                ...style,
            }}
        >
            {children}
        </span>
    )
}
