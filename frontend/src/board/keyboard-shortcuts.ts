import * as L from "lonna"

export function installKeyboardShortcut(
    scope: L.Scope,
    selector: (e: KeyboardEvent) => boolean,
    action: (e: KeyboardEvent) => void,
) {
    ;["keydown", "keyup", "keypress"].forEach((eventName) => {
        // Prevent default for all of these to prevent Backspace=Back behavior on Firefox
        L.fromEvent<KeyboardEvent>(document, eventName)
            .pipe(L.applyScope(scope))
            .forEach((e) => {
                if (selector(e)) {
                    e.preventDefault()
                    if (eventName === "keydown") {
                        action(e)
                    }
                }
            })
    })
}

export const plainKey =
    (...k: string[]) =>
    (event: KeyboardEvent) => {
        return !(event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) && k.includes(event.key)
    }

export const controlKey =
    (...k: string[]) =>
    (event: KeyboardEvent) => {
        return (event.metaKey || event.ctrlKey) && k.includes(event.key)
    }
