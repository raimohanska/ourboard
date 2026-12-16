import * as L from "lonna"
import { Dispatch } from "../store/board-store"
import { controlKey, installKeyboardShortcut } from "./keyboard-shortcuts"

export function itemUndoHandler(scope: L.Scope, dispatch: Dispatch) {
    installKeyboardShortcut(scope, controlKey("z"), (e) => {
        dispatch({ action: e.shiftKey ? "ui.redo" : "ui.undo" })
    })
}
