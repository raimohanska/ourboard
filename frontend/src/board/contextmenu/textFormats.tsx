import { CrdtEnabled, isTextItem } from "../../../../common/src/domain"
import { BoldIcon, ItalicIcon, UnderlineIcon } from "../../components/Icons"
import { canChangeTextFormat } from "../board-permissions"
import { SubmenuProps } from "./ContextMenuView"
import styles from "./ContextMenuView.module.css"

export function textFormatsMenu({ focusedItems, dispatch }: SubmenuProps) {
    const textItems = focusedItems.items.filter((i) => isTextItem(i) && i.crdt === CrdtEnabled)
    const singleText = focusedItems.items.length === 1 && textItems.length === focusedItems.items.length
    if (!singleText) return []
    const enabled = textItems.some(canChangeTextFormat)
    const className = enabled ? "icon" : "icon disabled"

    return [
        <div className={styles.group}>
            <span
                className={className}
                onClick={() => {
                    dispatch({
                        action: "ui.text.format",
                        itemIds: textItems.map((i) => i.id),
                        format: "bold",
                    })
                }}
                title="Bold"
            >
                <BoldIcon />
            </span>
            <span
                className={className}
                onClick={() => {
                    dispatch({
                        action: "ui.text.format",
                        itemIds: textItems.map((i) => i.id),
                        format: "italic",
                    })
                }}
                title="Italic"
            >
                <ItalicIcon />
            </span>
            <span
                className={className}
                onClick={() => {
                    dispatch({
                        action: "ui.text.format",
                        itemIds: textItems.map((i) => i.id),
                        format: "underline",
                    })
                }}
                title="Underline"
            >
                <UnderlineIcon />
            </span>
        </div>,
    ]
}
