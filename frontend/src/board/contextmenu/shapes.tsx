import * as _ from "lodash"
import { ComponentChildren } from "preact"
import { Color, isShapedItem, Item, NoteShape, ShapedItem } from "../../../../common/src/domain"
import { cx } from "../../components/cx"
import { ShapeDiamondIcon, ShapeRectIcon, ShapeRoundIcon, ShapeSquareIcon } from "../../components/Icons"
import { black, selectedColor } from "../../components/UIColors"
import { SubmenuProps } from "./ContextMenuView"
import styles from "./ContextMenuView.module.css"

const shapes = {
    square: ShapeSquareIcon,
    round: ShapeRoundIcon,
    rect: ShapeRectIcon,
    diamond: ShapeDiamondIcon,
}

type ShapeIcon = (c: Color, f?: Color) => ComponentChildren
type ShapeIconAndId = { id: NoteShape; svg: ShapeIcon }
const shapeSymbols: ShapeIconAndId[] = Object.entries(shapes).map(([id, svg]) => ({ id: id as NoteShape, svg }))

export function getShapeIcon(item: Item): ShapeIcon {
    return shapes[isShapedItem(item) ? item.shape || "square" : "square"]
}

export function shapesSubMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const shapedItems = focusedItems.items.filter(isShapedItem)
    if (shapedItems.length === 0) return []
    const currentShape = _.uniq(shapedItems.map((item) => item.shape)).length > 1 ? undefined : shapedItems[0]?.shape

    function changeShape(newShape: NoteShape) {
        return () => {
            const updated = shapedItems.map((item) => {
                const maxDim = Math.max(item.width, item.height)
                const dimensions =
                    newShape === "rect"
                        ? { width: maxDim * 1.2, height: maxDim / 1.2 }
                        : { width: maxDim, height: maxDim }
                return { id: item.id, shape: newShape, ...dimensions }
            }) as ShapedItem[]
            dispatch({ action: "item.update", boardId: board.get().id, items: updated })
        }
    }

    return [
        <div className={cx(styles.group, styles.shapes)}>
            {shapeSymbols.map((shape) => {
                return (
                    <span className="icon" onClick={changeShape(shape.id)}>
                        {shape.svg(currentShape === shape.id ? selectedColor : black)}
                    </span>
                )
            })}
        </div>,
    ]
}
