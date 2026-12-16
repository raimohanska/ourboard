import * as L from "lonna"
import { Board, Connection, Video } from "../../../common/src/domain"
import { memo, useOnce, useProperty } from "../components/hooks"
import { AssetStore } from "../store/asset-store"
import { Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { DragBorder } from "./DragBorder"
import { itemDragToMove } from "./item-dragmove"
import { itemSelectionHandler } from "./item-selection"
import { ToolController } from "./tool-selection"
import { itemZIndex } from "./zIndices"
import itemStyles from "./item.module.css"
import styles from "./VideoView.module.css"

export const VideoView = memo(
    ({
        id,
        video,
        assets,
        board,
        isLocked,
        focus,
        toolController,
        coordinateHelper,
        latestConnection,
        dispatch,
    }: {
        board: L.Property<Board>
        id: string
        video: L.Property<Video>
        isLocked: L.Property<boolean>
        focus: L.Atom<BoardFocus>
        toolController: ToolController
        coordinateHelper: BoardCoordinateHelper
        latestConnection: L.Property<Connection | null>
        dispatch: Dispatch
        assets: AssetStore
    }) => {
        const { onClick, onTouchStart, selected, ref } = useOnce(() => {
            const { onClick, onTouchStart, selected } = itemSelectionHandler(
                id,
                "video",
                focus,
                toolController,
                board,
                coordinateHelper,
                latestConnection,
                dispatch,
            )
            const drag = itemDragToMove(
                id,
                board,
                focus,
                toolController,
                coordinateHelper,
                latestConnection,
                dispatch,
                false,
            )
            const ref = (el: HTMLElement | null) => {
                if (el) drag(el)
            }
            return { onClick, onTouchStart, selected, ref }
        })
        const p = useProperty(video)
        const locked = useProperty(isLocked)
        const isSelected = useProperty(selected)
        return (
            <span
                className={itemStyles.item}
                data-test="item-video"
                data-selected={isSelected}
                data-locked={locked}
                onClick={onClick}
                onTouchStart={onTouchStart}
                ref={ref}
                style={{
                    top: 0,
                    left: 0,
                    transform: `translate(${p.x}em, ${p.y}em)`,
                    height: p.height + "em",
                    width: p.width + "em",
                    zIndex: itemZIndex(p),
                    position: "absolute",
                }}
            >
                <video id="video" className={styles.video} controls={true} preload="none">
                    <source id="mp4" src={assets.getAsset(p.assetId, p.src)} type="video/mp4" />
                    <p>Your user agent does not support the HTML5 Video element.</p>
                </video>
                {locked && <span>🔒</span>}
                <DragBorder {...{ id, board, toolController, coordinateHelper, latestConnection, focus, dispatch }} />
            </span>
        )
    },
)
