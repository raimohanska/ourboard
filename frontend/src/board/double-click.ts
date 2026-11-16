import * as L from "lonna"
import { IS_TOUCHSCREEN, isSingleTouch } from "./touchScreen"

// Set on a touch event to stop it from counting towards a double click
type DoubleClickPreventable = { PREVENT_DBL_CLICK?: boolean }

export function installDoubleClickHandler(scope: L.Scope, action: (e: UIEvent) => void) {
    if (IS_TOUCHSCREEN) {
        let previousClick = 0
        L.fromEvent<TouchEvent>(window, "touchstart")
            .pipe(L.applyScope(scope))
            .forEach((e) => {
                if (isSingleTouch(e)) {
                    if (!!(e as TouchEvent & DoubleClickPreventable).PREVENT_DBL_CLICK) {
                        return
                    }
                    const now = new Date().getTime()
                    if (now - previousClick < 300) {
                        action(e)
                    }
                    previousClick = now
                }
            })
    } else {
        L.fromEvent<MouseEvent>(window, "dblclick")
            .pipe(L.applyScope(scope))
            .forEach((e) => {
                e.preventDefault()
                action(e)
            })
    }
}

export function preventDoubleClick(e: TouchEvent) {
    ;(e as TouchEvent & DoubleClickPreventable).PREVENT_DBL_CLICK = true
}
