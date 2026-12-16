import * as L from "lonna"
import { useEffect, useRef } from "preact/hooks"
import { AccessListEntry, BoardAccessPolicy, BoardAccessPolicyDefined } from "../../../common/src/domain"
import { Checkbox, TextInput } from "../components/components"
import { defaultAccessPolicy, LoggedIn } from "../store/user-session-store"
import { useOnce, useProperty, useScope } from "./hooks"
import styles from "./BoardAccessPolicyEditor.module.css"
import formRow from "./formRow.module.css"

type BoardAccessPolicyEditorProps = {
    accessPolicy: L.Atom<BoardAccessPolicy>
    user: LoggedIn
}
export const BoardAccessPolicyEditor = ({ accessPolicy, user }: BoardAccessPolicyEditorProps) => {
    const scope = useScope()
    const restrictAccessToggle = useOnce(() => {
        const originalPolicy = accessPolicy.get()
        const restrictAccessToggle = L.atom(!!originalPolicy && !originalPolicy.publicWrite)
        restrictAccessToggle.pipe(L.changes, L.applyScope(scope)).forEach((restrict) => {
            accessPolicy.set(defaultAccessPolicy(user, restrict))
        })
        return restrictAccessToggle
    })
    const policy = useProperty(accessPolicy)

    return (
        <div>
            <div className={styles.toggle}>
                <Checkbox checked={restrictAccessToggle}>
                    Restrict access to specific domains / email addresses
                </Checkbox>
            </div>
            <div className={styles.details}>
                {!!policy && !policy.publicWrite && (
                    <BoardAccessPolicyDetailsEditor accessPolicy={accessPolicy} user={user} />
                )}
            </div>
        </div>
    )
}

function parseAccessListEntry(input: string): AccessListEntry | null {
    // LMAO at this validation
    return input.includes("@")
        ? { email: input, access: "read-write" }
        : input.includes(".")
          ? { domain: input, access: "read-write" }
          : null
}

const BoardAccessPolicyDetailsEditor = ({
    accessPolicy,
    user,
}: {
    accessPolicy: L.Atom<BoardAccessPolicy>
    user: LoggedIn
}) => {
    const scope = useScope()
    const atoms = useOnce(() => {
        // The policy becomes undefined when the session changes, which can happen before this unmounts.
        const policy = accessPolicy.pipe(L.filter((p): p is BoardAccessPolicyDefined => !!p, scope))
        const allowPublicReadRaw = L.view(policy, "publicRead")
        return {
            allowList: L.view(policy, "allowList"),
            allowPublicRead: L.atom<boolean>(
                L.view(allowPublicReadRaw, (r) => !!r),
                allowPublicReadRaw.set,
            ),
            currentInputText: L.atom(""),
        }
    })
    const allowList = useProperty(atoms.allowList)
    const currentInputValid = parseAccessListEntry(useProperty(atoms.currentInputText)) !== null

    const inputRef = useRef<HTMLInputElement>(null)
    useEffect(() => {
        // Autofocus email/domain input field for better UX
        inputRef.current?.focus()
    }, [])

    function addToAllowListIfValid(input: string) {
        const entry: AccessListEntry | null = parseAccessListEntry(input)
        if (entry) {
            atoms.allowList.modify((w) => [entry, ...w])
            atoms.currentInputText.set("")
        }
    }

    return (
        <>
            <div className={formRow.row}>
                <TextInput inputRef={inputRef} value={atoms.currentInputText} placeholder="Enter email or domain" />
                <button
                    className={styles.button}
                    onClick={(e) => {
                        e.preventDefault()
                        addToAllowListIfValid(atoms.currentInputText.get())
                    }}
                    disabled={!currentInputValid}
                >
                    Add
                </button>
            </div>

            {allowList.map((entry) => (
                <div key={entry} className={formRow.row}>
                    <div className={styles.entry}>
                        {"domain" in entry
                            ? `Allowing everyone with an email address ending in ${entry.domain}`
                            : `Allowing user ${entry.email} (${entry.access})`}
                    </div>
                    <button
                        type="button"
                        className={styles.button}
                        disabled={"email" in entry ? entry.email === user.email : false}
                        onClick={() => atoms.allowList.modify((w) => w.filter((e) => e !== entry))}
                    >
                        Remove
                    </button>
                </div>
            ))}

            <p className={styles.allowPublicRead}>
                <Checkbox checked={atoms.allowPublicRead}>Anyone with the link can view</Checkbox>
            </p>
        </>
    )
}
