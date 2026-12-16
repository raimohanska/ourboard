import { Fragment, h } from "harmaja"
import * as L from "lonna"
import { Checkbox } from "./components"
import styles from "./BoardCrdtModeSelector.module.css"

type BoardCrdtModeSelectorProps = {
    useCollaborativeEditing: L.Atom<boolean>
}
export const BoardCrdtModeSelector = ({ useCollaborativeEditing }: BoardCrdtModeSelectorProps) => {
    return (
        <div className={styles.toggle}>
            <Checkbox checked={useCollaborativeEditing}>Experimental: use collaborative text editor</Checkbox>
        </div>
    )
}
