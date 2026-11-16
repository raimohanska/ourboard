import * as L from "lonna"
import Quill from "quill"
import QuillCursors from "quill-cursors"
import { QuillBinding } from "y-quill"
import {
    AccessLevel,
    Board,
    LocalUIEvent,
    TextItem,
    canWrite,
    getAlign,
    getHorizontalAlign,
    getItemBackground,
} from "../../../common/src/domain"
import { CRDTStore } from "../store/crdt-store"
import { getAlignItems } from "./ItemView"
import { BoardFocus } from "./board-focus"
import { contrastingColor } from "./contrasting-color"
import { preventDoubleClick } from "./double-click"
import PasteLinkOverText from "./quillPasteLinkOverText"
import ClickableLink from "./quillClickableLink"
import { cx } from "../components/cx"
import { memo, useOnce, useProperty, useScope } from "../components/hooks"
import styles from "./CollaborativeTextView.module.css"

Quill.register("modules/cursors", QuillCursors)
Quill.register("modules/pasteLinkOverText", PasteLinkOverText)
Quill.register(ClickableLink)

interface CollaborativeTextViewProps {
    className: string
    item: L.Property<TextItem>
    board: L.Property<Board>
    id: string
    accessLevel: L.Property<AccessLevel>
    focus: L.Atom<BoardFocus>
    itemFocus: L.Property<"none" | "selected" | "dragging" | "editing">
    crdtStore: CRDTStore
    isLocked: L.Property<boolean>
    uiEvents: L.EventStream<LocalUIEvent>
}
export const CollaborativeTextView = memo(function CollaborativeTextView({
    className,
    id,
    item,
    board,
    accessLevel,
    focus,
    itemFocus,
    isLocked,
    crdtStore,
    uiEvents,
}: CollaborativeTextViewProps) {
    const scope = useScope()
    const editor = useOnce(() => {
        const quillEditor = L.atom<Quill | null>(null)

        accessLevel.applyScope(scope).forEach((al) => {
            quillEditor.get()?.enable(canWrite(al))
        })

        function initQuill(el: HTMLElement | null) {
            if (!el) return
            const quill = new Quill(el, {
                modules: {
                    cursors: true,
                    toolbar: false,
                    pasteLinkOverText: true,
                    history: {
                        userOnly: true, // Local undo shouldn't undo changes from remote users
                    },
                },
                theme: "snow",
                readOnly: !canWrite(accessLevel.get()),
            })
            const crdt = crdtStore.getBoardCrdt(board.get().id)
            const ytext = crdt.getField(id, "text")
            new QuillBinding(ytext, quill, crdt.awareness)
            quillEditor.set(quill)
            // A new item is already being edited when it first renders
            if (itemFocus.get() === "editing") onEditingChange(true)
        }

        function onEditingChange(editing: boolean) {
            const q = quillEditor.get()
            if (q) {
                if (editing) {
                    const multipleLines =
                        q
                            .getText()
                            .split("\n")
                            .filter((x) => x).length > 1
                    if (!multipleLines) {
                        // For one-liners, select the whole text on double click
                        q.setSelection(0, 1000000)
                    }
                } else {
                    q.blur()
                }
            }
        }

        L.view(itemFocus, (f) => f === "editing")
            .applyScope(scope)
            .forEach(onEditingChange)

        L.view(item, getAlign, getHorizontalAlign)
            .applyScope(scope)
            .onChange((align) => {
                quillEditor.get()?.formatText(0, 10000000, "align", align === "left" ? "" : align)
            })

        uiEvents.applyScope(scope).forEach((e) => {
            if (e.action === "ui.text.format" && e.itemIds.includes(id)) {
                const quill = quillEditor.get()
                const selection = quill?.getSelection()
                const format = selection && quill?.getFormat(selection)
                const newValue = !(format && format[e.format])
                quill?.format(e.format, newValue)
            }
        })

        return {
            quillEditor,
            initQuill,
            fontSize: L.view(item, (i) => `${i.fontSize ? i.fontSize : 1}em`),
            color: L.view(item, getItemBackground, contrastingColor),
            alignItems: L.view(item, getAlignItems),
            pointerEvents: L.view(itemFocus, isLocked, (f, l) =>
                f === "editing" || f === "selected" || l ? "auto" : "none",
            ),
            touch: { moves: 0 },
        }
    })
    const fontSize = useProperty(editor.fontSize)
    const color = useProperty(editor.color)
    const alignItems = useProperty(editor.alignItems)
    const pointerEvents = useProperty(editor.pointerEvents)

    function handleClick() {
        if (itemFocus.get() === "selected") {
            focus.set({ status: "editing", itemId: id })
        }
    }

    return (
        <div
            className={cx(styles.wrapper, item.get().type === "text" && styles.fullHeight, className)}
            data-test="item-text-editor"
            onKeyUp={(e) => {
                e.stopPropagation()
                if (e.key === "Escape") {
                    focus.set({ status: "selected", itemIds: new Set([id]), connectionIds: new Set() })
                }
            }}
            onKeyDown={(e) => {
                e.stopPropagation()
            }}
            onKeyPress={(e) => {
                e.stopPropagation()
            }}
            onDblClick={(e) => {
                e.stopPropagation()
                editor.quillEditor.get()?.focus()
            }}
            onTouchStart={(e) => {
                preventDoubleClick(e)
                editor.touch.moves = 0
            }}
            onTouchMove={() => editor.touch.moves++}
            onTouchEnd={() => {
                if (editor.touch.moves === 0) {
                    // This is a way to detect a tap (vs swipe)
                    editor.quillEditor.get()?.focus()
                }
            }}
            onClick={handleClick}
            style={{ alignItems }}
        >
            <div className={styles.editor} style={{ fontSize, color, pointerEvents }} ref={editor.initQuill} />
        </div>
    )
})
