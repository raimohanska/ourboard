import { isTextItem } from "../../../../common/src/domain"
import { DecreaseFontSizeIcon, IncreaseFontSizeIcon } from "../../components/Icons"
import { canChangeFont } from "../board-permissions"
import { SubmenuProps } from "./ContextMenuView"
import styles from "./ContextMenuView.module.css"

export function fontSizesMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const textItems = focusedItems.items.filter(isTextItem)
    if (textItems.length === 0) return []
    const enabled = textItems.some(canChangeFont)
    const className = enabled ? "icon" : "icon disabled"

    function increaseFont() {
        if (!enabled) return
        dispatch({
            action: "item.font.increase",
            boardId: board.get().id,
            itemIds: textItems.map((i) => i.id),
        })
    }
    function decreaseFont() {
        if (!enabled) return
        dispatch({
            action: "item.font.decrease",
            boardId: board.get().id,
            itemIds: textItems.map((i) => i.id),
        })
    }

    return [
        <div className={styles.group}>
            <span className={className} onClick={increaseFont} title="Bigger font">
                <IncreaseFontSizeIcon />
            </span>
            <span className={className} onClick={decreaseFont} title="Smaller font">
                <DecreaseFontSizeIcon />
            </span>
        </div>,
    ]
}
