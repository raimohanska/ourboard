import * as L from "lonna"
import { Board, Item } from "../../../../common/src/domain"
import { Rect } from "../../../../common/src/geometry"
import { cx } from "../../components/cx"
import { memo, useElementRef, useListItems, useOnce, useProperty } from "../../components/hooks"
import { ZoomAndScrollControls } from "../board-scroll-and-zoom"
import { DND_GHOST_HIDING_IMAGE } from "../item-drag"
import { onSingleTouch } from "../touchScreen"
import { ZoomControls } from "./ZoomControls"
import toolbar from "./toolbar.module.css"
import styles from "./MiniMapView.module.css"

const minimapWidthPx = 125

export const MiniMapView = ({
    viewRect,
    board,
    increaseZoom,
    decreaseZoom,
    resetZoom,
    zoomEnabled,
}: { viewRect: L.Atom<Rect>; board: L.Property<Board>; zoomEnabled: boolean } & Pick<
    ZoomAndScrollControls,
    "increaseZoom" | "decreaseZoom" | "resetZoom"
>) => {
    const { boardWidth, boardHeight, items, contentElement, onDragStart, onDragEnd, onDragOver, onClick } = useOnce(
        () => {
            const aspectRatio = () => minimapWidthPx / board.get().width
            let startDrag: DragEvent | null = null
            let startViewRect: Rect | null = null
            function onDragEnd() {
                startDrag = null
            }
            function onDragStart(e: DragEvent) {
                startDrag = e
                startViewRect = viewRect.get()
                e.dataTransfer?.setDragImage(DND_GHOST_HIDING_IMAGE, 0, 0)
            }
            function onDragOver(e: DragEvent) {
                if (startDrag && startViewRect) {
                    const xDiff = e.clientX - startDrag.clientX
                    const yDiff = e.clientY - startDrag.clientY
                    const ar = aspectRatio()
                    const newRect = {
                        ...startViewRect,
                        x: startViewRect.x + xDiff / ar,
                        y: startViewRect.y + yDiff / ar,
                    }
                    viewRect.set(newRect)
                }
            }
            const contentElement = L.atom<HTMLDivElement | null>(null)
            function onClick(e: MouseEvent | Touch) {
                const elementArea = contentElement.get()?.getBoundingClientRect()
                if (!elementArea) return
                const ar = aspectRatio()
                const x = (e.clientX - elementArea.x) / ar
                const y = (e.clientY - elementArea.y) / ar
                viewRect.modify((rect) => ({
                    ...rect,
                    x: x - rect.width / 2,
                    y: y - rect.height / 2,
                }))
            }
            return {
                boardWidth: L.view(board, (b) => b.width),
                boardHeight: L.view(board, (b) => b.height),
                items: L.view(L.view(board, "items"), Object.values),
                contentElement,
                onDragStart,
                onDragEnd,
                onDragOver,
                onClick,
            }
        },
    )
    const width = useProperty(boardWidth)
    const height = useProperty(boardHeight)
    const minimap = { width: minimapWidthPx, height: (minimapWidthPx / width) * height }
    const ratio = minimap.width / width
    const minimapItems = useListItems(items, (i) => i.id)
    const contentRef = useElementRef(contentElement)

    function onTouch(e: TouchEvent) {
        e.preventDefault()
        onSingleTouch(e, (touch) => onClick(touch))
    }

    return (
        <div
            className={cx(toolbar.toolbar, styles.minimap)}
            style={{ width: minimap.width + "px", height: minimap.height + "px" }}
            onDragOver={onDragOver}
            onTouchStart={onTouch}
            onTouchMove={onTouch}
            onTouchEnd={onTouch}
            onClick={onClick}
        >
            <div className={styles.content} ref={contentRef}>
                {minimapItems.map(([id, item]) => (
                    <MiniMapItem key={id} item={item} ratio={ratio} />
                ))}
                <ViewArea
                    viewRect={viewRect}
                    minimap={minimap}
                    boardSize={{ width, height }}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                />
            </div>
            <div className={cx(styles.zoomToolbar, !zoomEnabled && styles.disabled)}>
                <ZoomControls {...{ increaseZoom, decreaseZoom, resetZoom }} />
            </div>
        </div>
    )
}

type Size = { width: number; height: number }

/** Its own component, so that scrolling renders only the view area and not the items. */
const ViewArea = ({
    viewRect,
    minimap,
    boardSize,
    onDragStart,
    onDragEnd,
}: {
    viewRect: L.Property<Rect>
    minimap: Size
    boardSize: Size
    onDragStart: (e: DragEvent) => void
    onDragEnd: () => void
}) => {
    const vr = useProperty(viewRect)
    return (
        <div
            className={styles.viewArea}
            draggable={true}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            style={{
                width: `${(vr.width * minimap.width) / boardSize.width}px`,
                height: `${(vr.height * minimap.height) / boardSize.height}px`,
                left: `${Math.max(0, (vr.x * minimap.width) / boardSize.width)}px`,
                top: `${Math.max(0, (vr.y * minimap.height) / boardSize.height)}px`,
            }}
        />
    )
}

const MiniMapItem = memo(({ item, ratio }: { item: L.Property<Item>; ratio: number }) => {
    const i = useProperty(item)
    return (
        <span
            className={cx(styles.item, i.type === "container" && styles.containerItem)}
            style={{
                left: i.x * ratio + "px",
                top: i.y * ratio + "px",
                width: i.width * ratio + "px",
                height: i.height * ratio + "px",
            }}
        />
    )
})
