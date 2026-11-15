import { Fragment, h } from "harmaja"
import * as L from "lonna"
import { AccessLevel, Board, canWrite, Item, Note } from "../../../../common/src/domain"
import { BoardStore, Dispatch } from "../../store/board-store"
import { UserSessionState } from "../../store/user-session-store"
import { BoardCoordinateHelper } from "../board-coordinates"
import { BoardFocus } from "../board-focus"
import { ZoomAndScrollControls } from "../board-scroll-and-zoom"
import { BoardViewMessage } from "../BoardViewMessage"
import { ToolController } from "../tool-selection"
import { IS_TOUCHSCREEN } from "../touchScreen"
import { BackToAllBoardsLink } from "./BackToAllBoardsLink"
import { MainToolBar } from "./MainToolBar"
import { MiniMapView } from "./MiniMapView"
import { UndoRedo } from "./UndoRedo"
import { cx } from "../../components/cx"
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
    const touchMoveStart = L.bus<void>()
    const boardState = boardStore.state
    const boardAccessStatus = L.view(boardState, (s) => s.status)
    const tool = toolController.tool
    const toolsEnabled = L.view(boardAccessStatus, (s) => s === "online" || s === "offline")

    return (
        <div className={styles.layer}>
            <BoardViewMessage {...{ boardAccessStatus, sessionState }} />

            <div className={cx(toolbar.toolbar, styles.navigationToolbar)}>
                <BackToAllBoardsLink />
            </div>
            {L.view(accessLevel, canWrite, (writable) =>
                writable ? (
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
                        <div
                            className={L.view(toolsEnabled, (e) =>
                                cx(toolbar.toolbar, styles.undoRedoToolbar, !e && styles.disabled),
                            )}
                        >
                            <UndoRedo {...{ dispatch, boardStore }} />
                        </div>
                    </>
                ) : null,
            )}
            <MiniMapView
                board={board}
                viewRect={viewRect}
                increaseZoom={increaseZoom}
                decreaseZoom={decreaseZoom}
                resetZoom={resetZoom}
                zoomEnabled={toolsEnabled}
            />

            {L.view(focus, (f) => {
                if (f.status !== "adding") return null
                if (IS_TOUCHSCREEN) {
                    return (
                        <span className={styles.toolInstruction}>
                            {"Click on the board to place new item"}
                            {f.element}
                        </span>
                    )
                } else {
                    const style = L.view(coordinateHelper.currentBoardViewPortCoordinates, (p) => ({
                        position: "absolute",
                        left: `${p.x - 20}px`,
                        top: `${p.y - 20}px`,
                        pointerEvents: "none",
                    }))
                    return (
                        <span className={styles.addingItem} style={style}>
                            {f.element}
                        </span>
                    )
                }
            })}

            {L.view(focus, tool, (f, t) => {
                if (t !== "connect") return null
                const text =
                    f.status === "connection-adding"
                        ? "Finish by clicking on target"
                        : "Click on an item or location to make a connection"
                if (IS_TOUCHSCREEN) {
                    return <span className={styles.toolInstruction}>{text}</span>
                } else {
                    const style = L.view(coordinateHelper.currentBoardViewPortCoordinates, (p) => ({
                        position: "absolute",
                        left: `${p.x}px`,
                        top: `${p.y + 20}px`,
                        fontSize: "0.8rem",
                        pointerEvents: "none",
                        color: "#000000aa",
                    }))
                    return <span style={style}>{text}</span>
                }
            })}
        </div>
    )
}
