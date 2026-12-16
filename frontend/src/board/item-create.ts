import * as L from "lonna"
import { Board, Item, newContainer, newSimilarNote, newText, Note } from "../../../common/src/domain"
import { BoardFocus, getSelectedItem } from "./board-focus"
import { installDoubleClickHandler } from "./double-click"
import { installKeyboardShortcut, plainKey } from "./keyboard-shortcuts"

export function itemCreateHandler(
    scope: L.Scope,
    board: L.Property<Board>,
    focus: L.Property<BoardFocus>,
    latestNote: L.Property<Note>,
    boardElement: L.Property<HTMLElement | null>,
    onAdd: (item: Item) => void,
) {
    installKeyboardShortcut(scope, plainKey("n"), () => onAdd(newSimilarNote(latestNote.get())))
    installKeyboardShortcut(scope, plainKey("a"), () => onAdd(newContainer(board.get().crdt)))
    installKeyboardShortcut(scope, plainKey("t"), () => onAdd(newText(board.get().crdt)))

    installDoubleClickHandler(scope, (e) => {
        shouldCreateOnDblClick(e) && onAdd(newSimilarNote(latestNote.get()))
    })

    function shouldCreateOnDblClick(event: UIEvent) {
        if (event.target instanceof Node && boardElement.get()?.contains(event.target)) {
            const f = focus.get()
            const selectedElement = getSelectedItem(board.get())(focus.get())
            if (f.status === "none" || (selectedElement && selectedElement.type === "container")) {
                return true
            }
        }
        return false
    }
}
