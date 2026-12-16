import { ComponentChildren } from "preact"
import {
    Color,
    HorizontalAlign,
    ItemUpdate,
    TextItem,
    VerticalAlign,
    getAlign,
    getHorizontalAlign,
    getVerticalAlign,
    isTextItem,
    setHorizontalAlign,
    setVerticalAlign,
} from "../../../../common/src/domain"
import {
    TextAlignHorizontalCenterIcon,
    TextAlignHorizontalLeftIcon,
    TextAlignHorizontalRightIcon,
    TextAlignVerticalBottomIcon,
    TextAlignVerticalMiddleIcon,
    TextAlignVerticalTopIcon,
} from "../../components/Icons"
import { black, disabledColor } from "../../components/UIColors"
import { SubmenuProps } from "./ContextMenuView"
import { canChangeTextAlign } from "../board-permissions"
import styles from "./ContextMenuView.module.css"

export function textAlignmentsMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const textItems = focusedItems.items.filter(isTextItem)
    const allText = focusedItems.items.length > 0 && textItems.length === focusedItems.items.length
    if (!allText) return []

    const ha = getIfSame(
        focusedItems.items,
        (item) => (isTextItem(item) ? getHorizontalAlign(getAlign(item)) : null),
        "left",
    )
    const va = getIfSame(
        focusedItems.items,
        (item) => (isTextItem(item) ? getVerticalAlign(getAlign(item)) : null),
        "top",
    )

    function setAlign(modifyAlign: (i: TextItem) => ItemUpdate<TextItem>) {
        const updated = textItems.map((i) => modifyAlign(i))
        dispatch({ action: "item.update", boardId: board.get().id, items: updated })
    }

    const enabled = textItems.some(canChangeTextAlign)
    const className = enabled ? "icon" : "icon disabled"

    return [
        <div className={styles.group}>
            <span
                className={className}
                onClick={() => {
                    const hAlign: HorizontalAlign = hAligns[(hAligns.indexOf(ha) + 1) % hAligns.length]
                    setAlign((i) => setHorizontalAlign(i, hAlign))
                }}
                title="Horizontal align"
            >
                {horizontalIcons[ha](enabled ? black : disabledColor)}
            </span>
        </div>,
        <div className={styles.group}>
            <span
                className={className}
                onClick={() => {
                    const vAlign: VerticalAlign = vAligns[(vAligns.indexOf(va) + 1) % vAligns.length]
                    setAlign((i) => setVerticalAlign(i, vAlign))
                }}
                title="Vertical align"
            >
                {verticalIcons[va](enabled ? black : disabledColor)}
            </span>
        </div>,
    ]
}

const horizontalIcons: Record<HorizontalAlign, (color: Color) => ComponentChildren> = {
    left: () => <TextAlignHorizontalLeftIcon />,
    center: () => <TextAlignHorizontalCenterIcon />,
    right: () => <TextAlignHorizontalRightIcon />,
}
const verticalIcons: Record<VerticalAlign, (color: Color) => ComponentChildren> = {
    top: () => <TextAlignVerticalTopIcon />,
    middle: () => <TextAlignVerticalMiddleIcon />,
    bottom: () => <TextAlignVerticalBottomIcon />,
}
const hAligns: HorizontalAlign[] = ["left", "center", "right"]
const vAligns: VerticalAlign[] = ["top", "middle", "bottom"]

export function getIfSame<I, P>(items: I[], get: (item: I) => P | null, defaultValue: P) {
    let align: P | null = null
    for (let i = 0; i < items.length; i++) {
        const item = items[i]
        const itemAlign = get(item)
        if (align != null && itemAlign !== align) {
            // If not all share the same, exit
            align = null
            break
        }
        align = itemAlign
    }
    return align ?? defaultValue
}
