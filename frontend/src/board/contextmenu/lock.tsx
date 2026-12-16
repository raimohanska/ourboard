import { LockIcon, UnlockIcon } from "../../components/Icons"
import * as P from "../board-permissions"
import { SubmenuProps } from "./ContextMenuView"
import styles from "./ContextMenuView.module.css"

export function lockMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const all = focusedItems
    if (all.connections.length === 0 && all.items.length === 0) return []
    const canLock = all.items.some(P.canLock) || all.connections.some(P.canLock)
    const canUnlock = all.items.some(P.canUnlock) || all.connections.some(P.canUnlock)
    const enabled = canLock || canUnlock
    const nextLockState: "locked" | false = !canLock && canUnlock ? false : "locked"

    function setLocked() {
        if (!enabled) return
        const items = all.items.map((item) => ({ id: item.id, locked: nextLockState }))
        const connections = all.connections.map((connection) => ({ id: connection.id, locked: nextLockState }))
        dispatch({ action: "item.update", boardId: board.get().id, items, connections })
    }

    return [
        <div className={styles.group}>
            <span
                className={enabled ? "icon" : "icon disabled"}
                title={nextLockState === "locked" ? "Lock item(s)" : "Unlock item(s)"}
                onClick={setLocked}
            >
                {nextLockState === "locked" ? <LockIcon /> : <UnlockIcon />}
            </span>
        </div>,
    ]
}
