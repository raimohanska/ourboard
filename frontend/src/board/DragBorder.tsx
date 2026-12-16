import * as L from "lonna"
import { Board, Connection } from "../../../common/src/domain"
import { cx } from "../components/cx"
import { memo, useOnce } from "../components/hooks"
import { Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { itemDragToMove } from "./item-dragmove"
import { ToolController } from "./tool-selection"
import styles from "./DragBorder.module.css"

type Position = "left" | "right" | "top" | "bottom"

type DragBorderProps = {
    id: string
    coordinateHelper: BoardCoordinateHelper
    latestConnection: L.Property<Connection | null>
    focus: L.Atom<BoardFocus>
    board: L.Property<Board>
    toolController: ToolController
    dispatch: Dispatch
}

export const DragBorder = memo((props: DragBorderProps) => {
    return (
        <>
            <DragHandle {...props} position="left" />
            <DragHandle {...props} position="right" />
            <DragHandle {...props} position="top" />
            <DragHandle {...props} position="bottom" />
        </>
    )
})

const DragHandle = ({
    position,
    id,
    board,
    focus,
    toolController,
    coordinateHelper,
    latestConnection,
    dispatch,
}: DragBorderProps & { position: Position }) => {
    const ref = useOnce(() => {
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
        return (e: HTMLElement | null) => {
            if (e) drag(e)
        }
    })
    return <span ref={ref} draggable={true} className={cx(styles.edge, styles[position])} />
}
