import * as H from "harmaja"
import * as L from "lonna"
import { h } from "harmaja"
import { cx } from "./cx"
import styles from "./components.module.css"

export const TextInput = (
    props: { value: L.Atom<string | undefined> } & Omit<JSX.IntrinsicElements["input"], "value">,
) => {
    return (
        <input
            {...{
                type: props.type || "text",
                onInput: (e) => {
                    props.value.set(e.currentTarget.value)
                },
                ...props,
                value: props.value,
            }}
        />
    )
}

export const TextArea = (props: { value: L.Atom<string> } & Omit<JSX.IntrinsicElements["textarea"], "value">) => {
    return (
        <textarea
            {...{
                onInput: (e) => {
                    props.value.set(e.currentTarget.value)
                },
                ...props,
                value: props.value,
            }}
        />
    )
}

export const Checkbox = (props: { checked: L.Atom<boolean>; children?: H.HarmajaChildOrChildren }) => {
    return (
        <div
            className={styles.checkbox}
            onClick={(e) => {
                props.checked.modify((c: boolean) => !c)
                e.stopPropagation()
            }}
        >
            <span className={props.checked.pipe(L.map((c) => cx("icon", styles.box, c && styles.checked)))} />
            {props.children}
        </div>
    )
}
