import * as L from "lonna"
import { Board, checkBoardAccess } from "../../../../common/src/domain"
import { BoardAccessPolicyEditor } from "../../components/BoardAccessPolicyEditor"
import { useOnce, useProperty } from "../../components/hooks"
import { Dispatch, sessionState2UserInfo } from "../../store/board-store"
import { UserSessionState } from "../../store/user-session-store"
import styles from "./SharingModalDialog.module.css"

export const SharingModalDialog = ({
    board,
    sessionState,
    dismiss,
    dispatch,
}: {
    board: L.Property<Board>
    sessionState: L.Property<UserSessionState>
    dismiss: () => void
    dispatch: Dispatch
}) => {
    const { originalAccessPolicy, accessPolicy, copied } = useOnce(() => {
        const originalAccessPolicy = board.get().accessPolicy
        return { originalAccessPolicy, accessPolicy: L.atom(originalAccessPolicy), copied: L.atom(false) }
    })
    const isCopied = useProperty(copied)
    const changed = useProperty(accessPolicy) !== originalAccessPolicy
    const session = useProperty(sessionState)
    const adminAccess = checkBoardAccess(originalAccessPolicy, sessionState2UserInfo(session)) === "admin"

    function copyToClipboard() {
        navigator.clipboard.writeText(document.location.toString())
        copied.set(true)
        setTimeout(() => copied.set(false), 3000)
    }
    function saveChanges() {
        const policy = accessPolicy.get()
        if (policy) dispatch({ action: "board.setAccessPolicy", boardId: board.get().id, accessPolicy: policy })
        dismiss()
    }

    return (
        <span className={styles.sharing}>
            <h2>Sharing</h2>
            <button onClick={copyToClipboard}>Copy board link</button>
            {isCopied && <span className={styles.copied}>Copied to clipboard.</span>}
            {session.status === "logged-in" && adminAccess ? (
                <>
                    <h2>Manage board permissions</h2>
                    <BoardAccessPolicyEditor accessPolicy={accessPolicy} user={session} />
                    <p>
                        <button onClick={saveChanges} disabled={!changed}>
                            Save changes
                        </button>
                    </p>
                </>
            ) : originalAccessPolicy ? (
                <>
                    <h2>Board permissions</h2>
                    <p>You don't have the privileges to change board permissions</p>
                </>
            ) : (
                <>
                    <h2>Board permissions</h2>
                    <p>
                        Anonymous boards are accessible to anyone with the link. To control board permissions, create a
                        new board when logged in.
                    </p>
                </>
            )}
        </span>
    )
}
