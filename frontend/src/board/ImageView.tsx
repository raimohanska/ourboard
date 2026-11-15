import { h } from "harmaja"
import * as L from "lonna"
import { Board, Connection, Image } from "../../../common/src/domain"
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

export const ImageView = ({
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
    return (
        <span
            className={itemStyles.item}
            data-test="item-image"
            data-selected={selected}
            data-locked={isLocked}
            onClick={onClick}
            onTouchStart={onTouchStart}
            ref={itemDragToMove(id, board, focus, toolController, coordinateHelper, latestConnection, dispatch, false)}
            style={L.view(
                image,
                (p: Image): JSX.CSSProperties => ({
                    top: 0,
                    left: 0,
                    transform: `translate(${p.x}em, ${p.y}em)`,
                    height: p.height + "em",
                    width: p.width + "em",
                    zIndex: itemZIndex(p),
                    position: "absolute",
                }),
            )}
        >
            <img
                className={styles.image}
                loading="lazy"
                src={L.view(image, (i) => assets.getAsset(i.assetId, i.src))}
            />
            {L.view(isLocked, (l) => l && <span>🔒</span>)}
        </span>
    )
}
