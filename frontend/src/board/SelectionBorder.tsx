import * as L from "lonna"
import { Board } from "../../../common/src/domain"
import { cx } from "../components/cx"
import { memo, useOnce, useProperty } from "../components/hooks"
import { Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { canMove } from "./board-permissions"
import { onBoardItemDrag } from "./item-drag"
import styles from "./SelectionBorder.module.css"

type Horizontal = "left" | "right"
type Vertical = "top" | "bottom"
const borderOffset = 0.25

type SelectionBorderProps = {
    id: string
    coordinateHelper: BoardCoordinateHelper
    focus: L.Atom<BoardFocus>
    board: L.Property<Board>
    dispatch: Dispatch
}

export const SelectionBorder = memo((props: SelectionBorderProps) => {
    const { id, board } = props
    const item = useProperty(useOnce(() => L.view(board, (b) => b.items[id])))
    if (!item || item.hidden || !canMove(item)) return null

    return (
        <span
            className={styles.selection}
            style={{
                top: -borderOffset + "rem",
                left: -borderOffset + "rem",
                height: `calc(${item.height}em + 2 * ${borderOffset}rem)`,
                width: `calc(${item.width}em + 2 * ${borderOffset}rem)`,
                transform: `translate(${item.x}em, ${item.y}em)`,
            }}
        >
            <span className={cx(styles.corner, styles.top, styles.left)}></span>
            <DragCorner {...props} horizontal="left" vertical="top" />
            <DragCorner {...props} horizontal="left" vertical="bottom" />
            <DragCorner {...props} horizontal="right" vertical="top" />
            <DragCorner {...props} horizontal="right" vertical="bottom" />
        </span>
    )
})

const DragCorner = memo(
    ({
        id,
        board,
        coordinateHelper,
        focus,
        dispatch,
        vertical,
        horizontal,
    }: SelectionBorderProps & { vertical: Vertical; horizontal: Horizontal }) => {
        const ref = useOnce(() => (e: HTMLElement | null) => {
            if (!e) return
            onBoardItemDrag(
                e,
                id,
                board,
                focus,
                coordinateHelper,
                false,
                (b, _startPos, items, _connections, xDiff, yDiff) => {
                    const updatedItems = items.map(({ current, dragStartPosition }) => {
                        const maintainAspectRatio =
                            current.type === "image" || (current.type === "note" && current.shape !== "rect")
                        if (maintainAspectRatio) {
                            let minDiff = Math.min(Math.abs(xDiff), Math.abs(yDiff))
                            if (minDiff < 0.1) {
                                xDiff = 0
                                yDiff = 0
                            } else {
                                const aspectRatio = dragStartPosition.width / dragStartPosition.height
                                const invert =
                                    (horizontal === "left" && vertical === "bottom") ||
                                    (horizontal === "right" && vertical === "top")
                                const factor = invert ? -1 : 1

                                if (Math.abs(xDiff) === minDiff) {
                                    // x is the smaller adjustment, use that as basis
                                    yDiff = (minDiff / aspectRatio) * factor * sign(xDiff)
                                } else {
                                    xDiff = minDiff * aspectRatio * factor * sign(yDiff)
                                }
                            }
                        }

                        const x = horizontal === "left" ? dragStartPosition.x + xDiff : dragStartPosition.x
                        const y = vertical === "top" ? dragStartPosition.y + yDiff : dragStartPosition.y
                        const width = Math.max(
                            0.5,
                            horizontal === "left" ? dragStartPosition.width - xDiff : dragStartPosition.width + xDiff,
                        )

                        const height = Math.max(
                            0.5,
                            vertical === "top" ? dragStartPosition.height - yDiff : dragStartPosition.height + yDiff,
                        )
                        const updatedItem = {
                            id: current.id,
                            x,
                            y,
                            width,
                            height,
                        }
                        return updatedItem
                    })

                    dispatch({ action: "item.update", boardId: b.id, items: updatedItems })

                    function sign(x: number) {
                        return x / Math.abs(x)
                    }
                },
            )
        })

        return (
            <span
                ref={ref}
                draggable={true}
                className={cx(styles.corner, styles[horizontal], styles[vertical])}
                data-test={`resize-handle-${vertical}-${horizontal}`}
            />
        )
    },
)
