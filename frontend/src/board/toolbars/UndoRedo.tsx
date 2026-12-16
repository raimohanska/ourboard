import { RedoIcon, UndoIcon } from "../../components/Icons"
import { BoardStore, Dispatch } from "../../store/board-store"
import { cx } from "../../components/cx"
import { useProperty } from "../../components/hooks"
import toolbar from "./toolbar.module.css"

export function UndoRedo({ dispatch, boardStore }: { dispatch: Dispatch; boardStore: BoardStore }) {
    return (
        <div>
            <span className={cx("icon", toolbar.button)} title="Undo" onClick={() => dispatch({ action: "ui.undo" })}>
                <UndoIcon enabled={useProperty(boardStore.canUndo)} />
            </span>
            <span className={cx("icon", toolbar.button)} title="Redo" onClick={() => dispatch({ action: "ui.redo" })}>
                <RedoIcon enabled={useProperty(boardStore.canRedo)} />
            </span>
        </div>
    )
}
