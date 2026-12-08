import { h } from "harmaja"
import * as L from "lonna"
import { Rect } from "../../../common/src/geometry"
import styles from "./RectangularDragSelection.module.css"

export const RectangularDragSelection = ({ rect }: { rect: L.Property<Rect | null> }) => {
    return L.view(
        rect,
        (r) =>
            r && (
                <span
                    className={styles.selection}
                    style={{
                        left: r.x + "em",
                        top: r.y + "em",
                        width: r.width + "em",
                        height: r.height + "em",
                    }}
                />
            ),
    )
}
