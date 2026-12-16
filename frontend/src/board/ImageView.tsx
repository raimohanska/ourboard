import * as L from "lonna"
import { Board, Connection, Image } from "../../../common/src/domain"
import { memo, useOnce, useProperty } from "../components/hooks"
import { AssetStore } from "../store/asset-store"
import { Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { itemDragToMove } from "./item-dragmove"
import { itemSelectionHandler } from "./item-selection"
import { ToolController } from "./tool-selection"
import { itemZIndex } from "./zIndices"
import itemStyles from "./item.module.css"
import styles from "./ImageView.module.css"

export const ImageView = memo(
    ({
        id,
        image,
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
        image: L.Property<Image>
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
                "image",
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
        const p = useProperty(image)
        const locked = useProperty(isLocked)
        const isSelected = useProperty(selected)
        return (
            <span
                className={itemStyles.item}
                data-test="item-image"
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
                <img className={styles.image} loading="lazy" src={assets.getAsset(p.assetId, p.src)} />
                {locked && <span>🔒</span>}
            </span>
        )
    },
)
