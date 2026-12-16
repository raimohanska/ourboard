import { h } from "harmaja"
import * as L from "lonna"
import { signIn } from "../google-auth"
import { BoardAccessStatus } from "../store/board-store"
import { UserSessionState } from "../store/user-session-store"
import styles from "./BoardViewMessage.module.css"

export const BoardViewMessage = ({
    boardAccessStatus,
    sessionState,
}: {
    boardAccessStatus: L.Property<BoardAccessStatus>
    sessionState: L.Property<UserSessionState>
}) => {
    // TODO: login may be disabled due to Incognito mode or other reasons
    return L.combine(boardAccessStatus, L.view(sessionState, "status"), (s: BoardAccessStatus, sessionStatus) => {
        if (s === "not-found") {
            return (
                <div className={styles.message} data-test="board-status-message">
                    <div className={styles.text}>
                        <p>Board not found. A typo, maybe?</p>
                    </div>
                </div>
            )
        }
        if (s === "denied-permanently") {
            return (
                <div className={styles.message} data-test="board-status-message">
                    <div className={styles.text}>
                        <p>
                            Sorry, access denied. Click <a onClick={signIn}>here</a> to sign in with another account.
                        </p>
                    </div>
                </div>
            )
        }
        if (s === "login-required") {
            if (sessionStatus === "login-failed") {
                return (
                    <div className={styles.message} data-test="board-status-message">
                        <div className={styles.text}>
                            Something went wrong with logging in. Click <a onClick={signIn}>here</a> to try again.
                        </div>
                    </div>
                )
            }

            return (
                <div className={styles.message} data-test="board-status-message">
                    <div className={styles.text}>
                        This board is for authorized users only. Click <a onClick={signIn}>here</a> to sign in.
                    </div>
                </div>
            )
        }
        return null
    })
}
