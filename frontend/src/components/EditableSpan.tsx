import * as L from "lonna"
import { JSX, TargetedEvent, TargetedKeyboardEvent } from "preact"
import { useLayoutEffect, useRef } from "preact/hooks"
import { isFirefox } from "./browser"
import { useOnce, useProperty, useScope } from "./hooks"
import styles from "./EditableSpan.module.css"

export type EditableSpanProps = {
    value: L.Atom<string>
    editingThis: L.Atom<boolean>
    showIcon?: boolean
    commit?: () => void
    cancel?: () => void
} & JSX.IntrinsicElements["span"]

function clearSelection() {
    if (!isFirefox) {
        // Don't clear selection on Firefox, because for an unknown reason, the "selectAll" functionality below breaks after first clearSelection call.
        window.getSelection()?.removeAllRanges()
    }
}

export const EditableSpan = (props: EditableSpanProps) => {
    const { value, editingThis, showIcon, commit, cancel, ...rest } = props
    const scope = useScope()
    const nameElement = useRef<HTMLSpanElement>(null)
    const text = useProperty(value)
    const editing = useProperty(editingThis)

    useOnce(() =>
        editingThis.pipe(L.changes, L.applyScope(scope)).forEach((editing) => {
            if (editing) {
                setTimeout(() => {
                    nameElement.current?.focus()
                }, 1)
            } else {
                clearSelection()
            }
        }),
    )

    // The text isn't rendered as a child, because Preact would then rewrite it while the user types,
    // which moves the caret to the start.
    useLayoutEffect(() => {
        const element = nameElement.current
        if (element && element.textContent !== text) element.textContent = text
    }, [text])

    const onClick = (e: MouseEvent) => {
        if (e.shiftKey) return
        editingThis.set(true)
        e.preventDefault()
        e.stopPropagation()
    }

    const endEditing = () => {
        editingThis.set(false)
    }
    const onKeyPress = (e: TargetedKeyboardEvent<HTMLSpanElement>) => {
        if (e.key === "Enter") {
            e.preventDefault()
            commit && commit()
            editingThis.set(false)
        } else if (e.key === "Escape") {
            // esc
            cancel && cancel()
            editingThis.set(false)
            e.currentTarget.textContent = value.get()
        }
        e.stopPropagation() // To prevent propagating to higher handlers which, for instance prevent defaults for backspace
    }
    const onKey = (e: KeyboardEvent) => {
        e.stopPropagation() // To prevent propagating to higher handlers which, for instance prevent defaults for backspace
    }
    const onInput = (e: TargetedEvent<HTMLSpanElement>) => {
        value.set(e.currentTarget.textContent || "")
    }

    const onPaste = (e: ClipboardEvent) => {
        e.preventDefault()
        // Paste as plain text, remove formatting.
        var text = e.clipboardData?.getData("text/plain") ?? ""
        document.execCommand("insertHTML", false, text)
    }
    return (
        <span onClick={onClick} style={{ cursor: "pointer" }} {...rest}>
            {!!showIcon && <span className="icon edit" style={{ marginRight: "0.3em", fontSize: "0.8em" }} />}
            <span
                className={styles.editable}
                onBlur={endEditing}
                contentEditable={editing}
                style={text ? {} : { display: "inline-block", minWidth: "1em", minHeight: "1em" }}
                ref={nameElement}
                onKeyPress={onKeyPress}
                onKeyUp={onKeyPress}
                onKeyDown={onKey}
                onInput={onInput}
                onPaste={onPaste}
            />
        </span>
    )
}
