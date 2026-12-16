import * as L from "lonna"
import { VNode } from "preact"
import { UserSessionInfo } from "../../../../common/src/domain"
import { cx } from "../../components/cx"
import { useOnce, useProperty, useScope } from "../../components/hooks"
import { UserIcon } from "../../components/Icons"
import { Dispatch } from "../../store/board-store"
import { UserSessionState } from "../../store/user-session-store"
import { UserInfoModal } from "./UserInfoModal"
import styles from "./UserInfoView.module.css"

export const UserInfoView = ({
    state,
    dispatch,
    usersOnBoard,
    modalContent,
}: {
    state: L.Property<UserSessionState>
    usersOnBoard: L.Property<UserSessionInfo[]>
    dispatch: Dispatch
    modalContent: L.Atom<VNode | null>
}) => {
    const scope = useScope()
    const session = useProperty(state)

    function dismiss() {
        modalContent.set(null)
    }
    function showDialog() {
        modalContent.set(<UserInfoModal {...{ dispatch, state, dismiss }} />)
    }

    useOnce(() =>
        usersOnBoard
            .pipe(
                L.map((users) => users.length),
                L.changes,
                L.filter((l) => l > 1),
                L.takeUntil(L.later(5000, null)),
                L.take(1),
                L.applyScope(scope),
            )
            .forEach(() => {
                if (!state.get().nicknameSetByUser) {
                    showDialog()
                }
            }),
    )

    const pictureURL = session.status === "logged-in" ? session.picture : undefined
    return (
        <span
            className={cx(
                styles.userInfo,
                session.status === "logging-in-server" && styles.loggingIn,
                session.status === "logged-in" && styles.loggedIn,
            )}
        >
            <span className={cx("icon", styles.avatar)} data-test="user-info-button" onClick={showDialog}>
                {pictureURL ? <img src={pictureURL} /> : <UserIcon />}
            </span>
        </span>
    )
}
