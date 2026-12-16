import * as L from "lonna"
import { TargetedEvent } from "preact"
import { isURL, sanitizeHTML, createLinkHTML } from "./sanitizeHTML"
import { IS_TOUCHSCREEN } from "../board/touchScreen"
import { useElementRef, useOnce, useProperty, useScope } from "./hooks"
import styles from "./HTMLEditableSpan.module.css"

export type EditableSpanProps = {
    value: L.Atom<string>
    editingThis: L.Atom<boolean>
    editable: L.Property<boolean>
}

const isFirefox = navigator.userAgent.toLowerCase().indexOf("firefox") > -1
function clearSelection() {
    if (!isFirefox) {
        // Don't clear selection on Firefox, because for an unknown reason, the "selectAll" functionality below breaks after first clearSelection call.
        window.getSelection()?.removeAllRanges()
    }
}

export const HTMLEditableSpan = (props: EditableSpanProps) => {
    const { value, editingThis, editable } = props
    const scope = useScope()
    const editableElement = useOnce(() => {
        const editableElement = L.atom<HTMLSpanElement | null>(null)
        function startEditing() {
            setTimeout(() => {
                const el = editableElement.get()
                if (!el) return
                el.focus()
                if (!IS_TOUCHSCREEN) {
                    // On iPhone at least the selectAll command prevent the keyboard from showing up
                    document.execCommand("selectAll", false)
                }
            }, 1)
        }
        // A new item is already being edited when it first renders
        if (editingThis.get()) startEditing()
        editingThis.pipe(L.changes, L.applyScope(scope)).forEach((editing) => {
            if (editing) {
                startEditing()
            } else {
                clearSelection()
            }
        })

        // The content is kept in the DOM rather than rendered, so that rendering doesn't interfere with editing.
        const updateContent = () => {
            const e = editableElement.get()
            if (!e) return
            e.innerHTML = sanitizeHTML(value.get(), true)
        }

        L.combine(value.pipe(L.applyScope(scope)), editableElement, (v, e) => ({ v, e })).forEach(({ v, e }) => {
            if (!e) return
            if (e.innerHTML !== v) {
                updateContent()
            }
        })
        editingThis
            .pipe(
                L.changes,
                L.filter((e) => !e),
                L.applyScope(scope),
            )
            .forEach(updateContent)
        return editableElement
    })
    const isEmpty = useProperty(value) === ""
    const editing = useProperty(editingThis)
    const editableRef = useElementRef(editableElement)
    const canEdit = useProperty(editable)

    const onBlur = () => {
        // In Safari, Chrome, some spaces end up being non-breaking spaces in case of pasting content
        // vs typing it. Didn't find a better way to fix it yet. Replacing innerHTML while editing would
        // mess up cursor position, so we replace the nbsps onBlur instead.
        const content = value.get()
        const fixed = content.replaceAll("&nbsp;", " ")
        if (fixed !== content) {
            value.set(fixed)
        }
    }
    const onKeyPress = (e: KeyboardEvent) => {
        e.stopPropagation() // To prevent propagating to higher handlers which, for instance prevent defaults for backspace
    }

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey) {
            if (e.key === "b") {
                document.execCommand("bold", false)
                e.preventDefault()
            }
            if (e.key === "i") {
                document.execCommand("italic", false)
                e.preventDefault()
            }
        } else if (e.key === "Escape") {
            // esc
            editingThis.set(false)
        }
        e.stopPropagation() // To prevent propagating to higher handlers which, for instance prevent defaults for backspace
    }
    const onKeyUp = onKeyPress
    const onInput = (e: TargetedEvent<HTMLSpanElement>) => {
        value.set(e.currentTarget.innerHTML)
    }
    const onPaste = (e: ClipboardEvent) => {
        e.preventDefault()
        // Paste as plain text, remove formatting.
        var htmlText = e.clipboardData?.getData("text/html") || e.clipboardData?.getData("text/plain") || ""
        const sanitized = isURL(htmlText)
            ? createLinkHTML(htmlText, window.getSelection()?.toString() || undefined)
            : sanitizeHTML(htmlText)
        document.execCommand("insertHTML", false, sanitized)
    }

    const onTouch = (e: TouchEvent) => {
        if (!editingThis.get()) {
            editingThis.set(true)
        }
        e.stopPropagation()
    }

    return (
        <span style={{ cursor: "pointer" }}>
            <span
                className={styles.editable}
                onBlur={onBlur}
                contentEditable={editing && canEdit}
                style={isEmpty ? { display: "inline-block", minWidth: "1em", minHeight: "1em" } : {}}
                ref={editableRef}
                onKeyPress={onKeyPress}
                onKeyUp={onKeyUp}
                onKeyDown={onKeyDown}
                onInput={onInput}
                onPaste={onPaste}
                onTouchStart={onTouch}
                onTouchEnd={onTouch}
                onTouchCancel={onTouch}
                onDblClick={(e) => {
                    e.stopPropagation()
                    e.preventDefault()
                    editingThis.set(true)
                }}
            ></span>
        </span>
    )
}
