import * as L from "lonna"
import { Board } from "../../../common/src/domain"
import { useOnce, useProperty } from "../components/hooks"

export const SaveAsTemplate = ({ board }: { board: L.Property<Board | undefined> }) => {
    const currSavedBoard = useOnce(() => L.atom<Board | null>(null))

    function handleLocalTemplateSave() {
        const b = board.get()
        if (!b) return
        const saved = localStorage.getItem("rboard_templates")
        const templates = saved ? (JSON.parse(saved) as Record<string, Board>) : {}

        templates[b.name] = b
        localStorage.setItem("rboard_templates", JSON.stringify(templates))
        currSavedBoard.set(b)
    }

    const changed = useProperty(currSavedBoard) !== useProperty(board)
    return (
        <li
            className={changed ? "" : "disabled"}
            data-test="palette-save-as-template"
            onClick={() => handleLocalTemplateSave()}
        >
            Save as template
        </li>
    )
}
