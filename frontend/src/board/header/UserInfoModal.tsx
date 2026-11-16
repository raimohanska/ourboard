import * as L from "lonna"
import { TextInput } from "../../components/components"
import { useOnce, useProperty } from "../../components/hooks"
import { signIn, signOut } from "../../google-auth"
import { Dispatch } from "../../store/board-store"
import { canLogin, UserSessionState } from "../../store/user-session-store"
import styles from "./UserInfoModal.module.css"

export const UserInfoModal = ({
    state,
    dispatch,
    dismiss,
}: {
    state: L.Property<UserSessionState>
    dispatch: Dispatch
    dismiss: () => void
}) => {
    const session = useProperty(state)
    return (
        <span>
            <h2>Welcome to OurBoard</h2>
            {session.status === "logging-in-server" ? null : session.status === "logged-in" ? (
                <div>
                    <p>
                        You're signed in as <span>{session.name}</span> ({session.email}).
                    </p>
                    <p>
                        <a onClick={signOut}>Sign out</a> to access the board anonymously.
                    </p>
                </div>
            ) : (
                <div>
                    <p>
                        <span>Select nickname to be shown to others</span>
                        <NicknameEditor {...{ state, dispatch }} />
                    </p>
                    {canLogin(session) && (
                        <p>
                            Or <a onClick={signIn}>sign in</a> using your Google account.
                        </p>
                    )}
                </div>
            )}
            <p>
                <button className={styles.done} onClick={dismiss}>
                    Done
                </button>
            </p>
        </span>
    )
}

const NicknameEditor = ({ state, dispatch }: { state: L.Property<UserSessionState>; dispatch: Dispatch }) => {
    const nicknameAtom = useOnce(() =>
        L.atom(
            L.view(state, (s) => s.nickname ?? ""),
            (nickname) => dispatch({ action: "nickname.set", nickname }),
        ),
    )

    return <TextInput value={nicknameAtom} className={styles.nickname} data-test="nickname-input" />
}
