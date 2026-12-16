import * as L from "lonna"
import { AccessLevel, Board, canWrite, getItemBackground, TextItem } from "../../../common/src/domain"
import { emptySet } from "../../../common/src/sets"
import { memo, useOnce, useProperty } from "../components/hooks"
import { HTMLEditableSpan } from "../components/HTMLEditableSpan"
import { Dispatch } from "../store/board-store"
import { autoFontSize } from "./autoFontSize"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { contrastingColor } from "./contrasting-color"
import { ToolController } from "./tool-selection"

interface TextViewProps {
    className: string
    id: string
    item: L.Property<TextItem>
    dispatch: Dispatch
    board: L.Property<Board>
    toolController: ToolController
    accessLevel: L.Property<AccessLevel>
    focus: L.Atom<BoardFocus>
    itemFocus: L.Property<"none" | "selected" | "dragging" | "editing">
    coordinateHelper: BoardCoordinateHelper
    element: L.Property<HTMLElement | null>
}

export const TextView = memo(function TextView({
    className,
    id,
    item,
    dispatch,
    board,
    toolController,
    focus,
    coordinateHelper,
    itemFocus,
    accessLevel,
    element,
}: TextViewProps) {
    const { textAtom, editingThis, editable, color, fontSize } = useOnce(() => {
        const setEditing = (e: boolean) => {
            if (toolController.tool.get() === "connect") return // Don't switch to editing in middle of connecting
            dispatch({ action: "item.front", boardId: board.get().id, itemIds: [id] })
            focus.set(
                e
                    ? { status: "editing", itemId: id }
                    : { status: "selected", itemIds: new Set([id]), connectionIds: emptySet() },
            )
        }
        return {
            textAtom: L.atom(L.view(item, "text"), (text) =>
                dispatch({ action: "item.update", boardId: board.get().id, items: [{ id, text }] }),
            ),
            editingThis: L.atom(
                L.view(itemFocus, (f) => f === "editing"),
                setEditing,
            ),
            editable: L.view(accessLevel, canWrite),
            color: L.view(item, getItemBackground, contrastingColor),
            fontSize: autoFontSize(
                item,
                L.view(item, (i) => (i.fontSize ? i.fontSize : 1)),
                L.view(item, "text"),
                coordinateHelper,
                element,
            ),
        }
    })
    const currentFontSize = useProperty(fontSize)
    const currentColor = useProperty(color)
    return (
        <span
            className={className}
            data-test="item-text-editor"
            onDblClick={(e) => e.stopPropagation()}
            style={{ fontSize: currentFontSize, color: currentColor }}
        >
            <HTMLEditableSpan {...{ value: textAtom, editingThis, editable }} />
        </span>
    )
})
