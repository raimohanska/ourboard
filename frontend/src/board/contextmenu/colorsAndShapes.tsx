import { NOTE_COLORS } from "../../../../common/src/colors"
import { isColoredItem } from "../../../../common/src/domain"
import { cx } from "../../components/cx"
import { disabledColor } from "../../components/UIColors"
import { canChangeShapeAndColor } from "../board-permissions"
import { colorsSubMenu, swatchClassName } from "./colors"
import { SubmenuProps } from "./ContextMenuView"
import { getShapeIcon, shapesSubMenu } from "./shapes"
import styles from "./ContextMenuView.module.css"

function createSubMenu(props: SubmenuProps) {
    return (
        <div className={styles.submenu} data-test="submenu">
            {colorsSubMenu(props)}
            {shapesSubMenu(props)}
        </div>
    )
}

export function colorsAndShapesMenu(props: SubmenuProps) {
    const coloredItems = props.focusedItems.items.filter(isColoredItem)
    const item = coloredItems[0]
    if (!item) return []
    const enabled = coloredItems.some(canChangeShapeAndColor)
    const color = NOTE_COLORS.find((c) => c.color === item.color) || { name: "custom", color: item.color }
    const shapeIcon = getShapeIcon(item)

    return [
        <div className={styles.group}>
            <span
                className={cx(swatchClassName(color.name), !enabled && "disabled")}
                data-test="colors-and-shapes"
                onClick={() => props.submenu.modify((v) => (v === createSubMenu ? null : createSubMenu))}
            >
                {shapeIcon(enabled ? color.color : disabledColor, enabled ? color.color : undefined)}
            </span>
        </div>,
    ]
}
