import { Board, Container, Item, findItem, isContainer } from "../../../../common/src/domain"
import { TileIcon } from "../../components/Icons"
import { contentRect, organizeItems, packableItems } from "../item-organizer"
import { packItems } from "../item-packer"
import { SubmenuProps } from "./ContextMenuView"
import { canMove } from "../board-permissions"
import styles from "./ContextMenuView.module.css"

export function areaTilingMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const packables = findPackables(focusedItems.items)
    if (packables.length === 0) return []
    const enabled = packables.some(canMove)

    return [
        <div className={styles.group}>
            <span
                className={enabled ? "icon" : "icon disabled"}
                title="Organize contents"
                onClick={() => packArbitraryItems(packables)}
            >
                <TileIcon />
            </span>
        </div>,
    ]

    function packArbitraryItems(items: Item[]) {
        const b = board.get()
        const first = items[0]
        if (items.length === 1 && isContainer(first)) {
            packItemsInsideContainer(first, b)
        } else if (first?.containerId) {
            const parent = findItem(b)(first.containerId)
            if (parent && isContainer(parent)) packItemsInsideContainer(parent, b)
        }
    }
    function packItemsInsideContainer(container: Container, b: Board) {
        const targetRect = contentRect(container)
        const itemsToPack = packableItems(container, b)
        let organizedItems = organizeItems(itemsToPack, [], targetRect)
        if (organizedItems.length === 0) {
            console.log("Packing")
            // Already organized -> Pack into equal size to fit
            const packResult = packItems(targetRect, itemsToPack)

            if (!packResult.ok) {
                console.error("Packing container failed: " + packResult.error)
                return
            }
            organizedItems = packResult.packedItems
        }

        dispatch({ action: "item.update", boardId: board.get().id, items: organizedItems })
    }
}

function findPackables(items: Item[]) {
    if (items.length === 1) {
        if (isContainer(items[0])) return items
    }
    if (items.length >= 1) {
        const containerIds = new Set(items.map((i) => i.containerId))
        if (containerIds.size === 1 && [...containerIds][0]) return items
    }
    return []
}
