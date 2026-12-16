import * as L from "lonna"
import { ZoomAndScrollControls } from "./board-scroll-and-zoom"
import { controlKey, installKeyboardShortcut } from "./keyboard-shortcuts"

export function installZoomKeyboardShortcuts(
    scope: L.Scope,
    { resetZoom, increaseZoom, decreaseZoom }: ZoomAndScrollControls,
) {
    installKeyboardShortcut(scope, controlKey("+"), () => increaseZoom("preserveCursor"))
    installKeyboardShortcut(scope, controlKey("-"), () => decreaseZoom("preserveCursor"))
    installKeyboardShortcut(scope, controlKey("0"), () => resetZoom("preserveCursor"))
}
