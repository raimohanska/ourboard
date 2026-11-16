import * as L from "lonna"
import { ComponentChildren, Ref } from "preact"
import { cx } from "./cx"
import { useProperty } from "./hooks"
import styles from "./components.module.css"

type TextInputProps = {
    value: L.Atom<string>
    inputRef?: Ref<HTMLInputElement>
    className?: string
    placeholder?: string
    autoFocus?: boolean
}

export const TextInput = ({ value, inputRef, ...props }: TextInputProps) => {
    const current = useProperty(value)
    return (
        <input
            type="text"
            {...props}
            ref={inputRef}
            value={current}
            onInput={(e) => value.set(e.currentTarget.value)}
        />
    )
}

type TextAreaProps = { value: L.Atom<string>; className?: string; placeholder?: string }

export const TextArea = ({ value, ...props }: TextAreaProps) => {
    const current = useProperty(value)
    return <textarea {...props} value={current} onInput={(e) => value.set(e.currentTarget.value)} />
}

export const Checkbox = (props: { checked: L.Atom<boolean>; children?: ComponentChildren }) => {
    const checked = useProperty(props.checked)
    return (
        <div
            className={styles.checkbox}
            onClick={(e) => {
                props.checked.modify((c: boolean) => !c)
                e.stopPropagation()
            }}
        >
            <span className={cx("icon", styles.box, checked && styles.checked)} />
            {props.children}
        </div>
    )
}
