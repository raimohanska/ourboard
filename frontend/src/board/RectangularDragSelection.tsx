import * as L from "lonna"
import { Rect } from "../../../common/src/geometry"
import { useProperty } from "../components/hooks"
import styles from "./RectangularDragSelection.module.css"

export const RectangularDragSelection = ({ rect }: { rect: L.Property<Rect | null> }) => {
    const r = useProperty(rect)
    if (!r) return null
    return (
        <span
            className={styles.selection}
            style={{
                left: r.x + "em",
                top: r.y + "em",
                width: r.width + "em",
                height: r.height + "em",
            }}
        />
    )
}
