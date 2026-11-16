import * as L from "lonna"
import { Board } from "../../../common/src/domain"
import { BoardFocus } from "./board-focus"
import { controlKey, installKeyboardShortcut } from "./keyboard-shortcuts"

export function itemSelectAllHandler(scope: L.Scope, board: L.Property<Board>, focus: L.Atom<BoardFocus>) {
    installKeyboardShortcut(scope, controlKey("a"), () =>
        focus.set({
            status: "selected",
            itemIds: new Set(Object.keys(board.get().items)),
            connectionIds: new Set(board.get().connections.map((c) => c.id)),
        }),
    )
}
