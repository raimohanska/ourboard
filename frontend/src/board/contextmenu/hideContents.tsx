import { isContainer } from "../../../../common/src/domain"
import { VisibilityIcon, VisibilityOffIcon } from "../../components/Icons"
import { canChangeVisibility } from "../board-permissions"
import { hasContentHidden, toggleContentsHidden } from "../item-hide-contents"
import { SubmenuProps } from "./ContextMenuView"
import styles from "./ContextMenuView.module.css"

export function hideContentsMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const containers = focusedItems.items.filter(isContainer)
    const containersOrContained = focusedItems.items.filter((i) => isContainer(i) || !!i.containerId)
    if (containersOrContained.length === 0) return []
    const enabled = containersOrContained.some(canChangeVisibility)
    const className = enabled ? "icon" : "icon disabled"
    const hidden = hasContentHidden(containers)

    return [
        <div className={styles.group}>
            <span
                className={className}
                onClick={() => {
                    toggleContentsHidden(focusedItems.items, board.get(), dispatch)
                }}
                title={hidden ? "Show contents" : "Hide contents"}
            >
                {hidden ? <VisibilityOffIcon /> : <VisibilityIcon />}
            </span>
        </div>,
    ]
}
