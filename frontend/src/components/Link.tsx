import { JSX } from "preact"
import { navigate } from "../board-navigation"

export function Link(props: JSX.IntrinsicElements["a"] & { href: string }) {
    const onClick = (e: MouseEvent) => {
        if (!(e.altKey || e.shiftKey || e.metaKey || e.ctrlKey)) {
            navigate(props.href)
            e.stopPropagation()
            e.preventDefault()
        }
    }
    return <a {...props} onClick={onClick} />
}
