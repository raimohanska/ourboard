import * as L from "lonna"

export function onClickOutside(scope: L.Scope, elem: L.Property<HTMLElement | null>, handler: () => void) {
    L.fromEvent<MouseEvent>(window, "mousedown")
        .pipe(L.applyScope(scope))
        .forEach((event) => {
            if (!elem.get()?.contains(event.target as Node)) {
                handler()
            }
        })
}
