import { h } from "harmaja"
import { ResetZoomIcon, ZoomInIcon, ZoomOutIcon } from "../../components/Icons"
import { ZoomAndScrollControls } from "../board-scroll-and-zoom"
import { cx } from "../../components/cx"
import toolbar from "./toolbar.module.css"
import styles from "./ZoomControls.module.css"

export function ZoomControls({
    increaseZoom,
    decreaseZoom,
    resetZoom,
}: Pick<ZoomAndScrollControls, "increaseZoom" | "decreaseZoom" | "resetZoom">) {
    return (
        <span className={styles.zoomControls} onClick={(e) => e.stopPropagation()}>
            <span className={cx("icon", toolbar.button)} title="Zoom in" onClick={() => increaseZoom("preserveCenter")}>
                <ZoomInIcon />
            </span>
            <span className={cx("icon", toolbar.button)} title="Reset zoom" onClick={() => resetZoom("preserveCenter")}>
                <ResetZoomIcon />
            </span>
            <span
                className={cx("icon", toolbar.button)}
                title="Zoom out"
                onClick={() => decreaseZoom("preserveCenter")}
            >
                <ZoomOutIcon />
            </span>
        </span>
    )
}
