import * as L from "lonna"
import * as R from "ramda"
import * as uuid from "uuid"
import {
    BoardAccessPolicy,
    BoardStub,
    CrdtDisabled,
    CrdtEnabled,
    EventFromServer,
    exampleBoard,
    RecentBoard,
    ServerConfig,
} from "../../../common/src/domain"
import { boardPath, createBoardAndNavigate } from "../board-navigation"
import { localStorageAtom } from "../board/local-storage-atom"
import { IS_TOUCHSCREEN } from "../board/touchScreen"
import { BoardAccessPolicyEditor } from "../components/BoardAccessPolicyEditor"
import { BoardCrdtModeSelector } from "../components/BoardCrdtModeSelector"
import { TextInput } from "../components/components"
import { cx } from "../components/cx"
import formRow from "../components/formRow.module.css"
import { useOnce, useProperty, useScope } from "../components/hooks"
import { Link } from "../components/Link"
import { signIn, signOut } from "../google-auth"
import { Dispatch } from "../store/board-store"
import { RecentBoards } from "../store/recent-boards"
import { canLogin, defaultAccessPolicy, UserSessionState } from "../store/user-session-store"
import styles from "./DashboardView.module.css"

export const DashboardView = ({
    sessionState,
    dispatch,
    recentBoards,
    eventsFromServer,
    serverConfig,
}: {
    sessionState: L.Property<UserSessionState>
    recentBoards: RecentBoards
    dispatch: Dispatch
    eventsFromServer: L.EventStream<EventFromServer>
    serverConfig: L.Property<ServerConfig | null>
}) => {
    const boardName = useOnce(() => L.atom(""))
    const user = useProperty(sessionState)
    return (
        <div className={styles.dashboard}>
            <div className={styles.content}>
                <header className={styles.header}>
                    <h1 id="app-title" className={styles.title} data-test="app-title">
                        OurBoard
                    </h1>
                    <p className={styles.tagline}>
                        Free and <a href="https://github.com/raimohanska/r-board">open-source</a>{" "}
                        online&nbsp;whiteboard.
                    </p>
                </header>
                <div className={styles.userInfo}>
                    {user.status === "logged-in" ? (
                        <>
                            <span title={user.email}>{user.name}</span>
                            <a onClick={signOut}>Sign out</a>
                        </>
                    ) : canLogin(user) ? (
                        <a onClick={signIn}>Sign in</a>
                    ) : null}
                </div>
                <main className={styles.main}>
                    <CreateBoard
                        {...{ dispatch, sessionState, boardName, recentBoards, eventsFromServer, serverConfig }}
                    />
                    <div>
                        <div className={styles.userContent}>
                            <RecentBoardsView {...{ recentBoards, boardName }} />
                        </div>
                    </div>
                    <Welcome {...{ recentBoards, dispatch, eventsFromServer, sessionState }} />
                </main>
            </div>
            <div className={styles.sponsor}>
                Sponsored by{" "}
                <a href="https://www.reaktor.com">
                    <img className={styles.logo} src="/img/reaktor-logo.jpg" />
                </a>
            </div>
        </div>
    )
}

const defaultLimit = 25

const RecentBoardsView = ({ recentBoards, boardName }: { recentBoards: RecentBoards; boardName: L.Atom<string> }) => {
    const { edit, limit, sort } = useOnce(() => ({
        edit: L.atom(false),
        limit: localStorageAtom("recentBoards.limit", defaultLimit),
        sort: localStorageAtom<"recent-first" | "alphabetical">("recentBoards.sort", "recent-first"),
    }))
    const filter = useProperty(boardName)
    const editing = useProperty(edit)
    const currentLimit = useProperty(limit)
    const currentSort = useProperty(sort)

    const matchingBoards = useProperty(recentBoards.recentboards).filter((b) =>
        b.name.toLowerCase().includes(filter.toLowerCase()),
    )
    if (matchingBoards.length === 0) return <div />

    const boardsToShow = R.pipe(
        R.sortWith([R.descend(R.prop("opened"))]),
        (bs: RecentBoard[]) => bs.slice(0, currentLimit),
        R.sortWith([
            currentSort === "alphabetical" ? R.ascend((b) => b.name.toLowerCase()) : R.descend(R.prop("opened")),
        ]),
    )(matchingBoards)
    const moreBoards = matchingBoards.length - currentLimit
    const aLot = 7
    const lotsOfShownBoards = matchingBoards.length >= aLot

    function setOnClick<T>(atom: L.Atom<T>, value: T) {
        return (e: MouseEvent) => {
            e.preventDefault()
            atom.set(value)
        }
    }

    return (
        <div>
            <div className={cx(editing && styles.editing, !!filter && styles.filtered)} data-test="recent-boards">
                <h2>
                    {filter === "" ? "Your recent boards" : "Found in your recent boards"}
                    {IS_TOUCHSCREEN && (
                        <a className={styles.editToggle} onClick={() => edit.modify((e) => !e)}>
                            {editing ? "done" : "edit"}
                        </a>
                    )}
                </h2>
                <ul className={styles.boardList}>
                    {boardsToShow.map((b) => (
                        <li key={b.id} className={styles.recentBoard}>
                            <Link href={boardPath(b.id)}>{b.name}</Link>
                            <a className={styles.remove} onClick={() => recentBoards.removeRecentBoard(b)}>
                                remove
                            </a>
                        </li>
                    ))}
                </ul>
                <div className={styles.viewOptions}>
                    {moreBoards > 0 ? (
                        <a href="#" onClick={setOnClick(limit, Number.MAX_SAFE_INTEGER)}>
                            Show {moreBoards} more
                        </a>
                    ) : currentLimit === defaultLimit ? null : (
                        <a href="#" onClick={setOnClick(limit, defaultLimit)}>
                            Show less
                        </a>
                    )}
                    {lotsOfShownBoards ? (
                        currentSort === "alphabetical" ? (
                            <a href="#" onClick={setOnClick(sort, "recent-first")}>
                                Show recent first
                            </a>
                        ) : (
                            <a href="#" onClick={setOnClick(sort, "alphabetical")}>
                                Sort alphabetically
                            </a>
                        )
                    ) : null}
                </div>
            </div>
        </div>
    )
}

const Welcome = ({
    recentBoards,
    dispatch,
    eventsFromServer,
    sessionState,
}: {
    recentBoards: RecentBoards
    dispatch: Dispatch
    eventsFromServer: L.EventStream<EventFromServer>
    sessionState: L.Property<UserSessionState>
}) => {
    function createTutorial() {
        createBoardAndNavigate(
            {
                id: uuid.v4(),
                name: "My personal tutorial board",
                templateId: "tutorial",
                accessPolicy: defaultAccessPolicy(sessionState.get(), false),
            },
            dispatch,
            eventsFromServer,
        )
    }
    const recent = useProperty(recentBoards.recentboards)
    const showWelcome = recent.length < 3 && !recent.some((b) => b.name.toLowerCase().includes("tutorial"))
    const showExampleLink = !recent.some((b) => b.id === exampleBoard.id)
    return (
        <span>
            {showWelcome ? (
                <div>
                    <h2>Welcome to OurBoard!</h2>
                    <p>
                        Let us create a <a onClick={createTutorial}>Tutorial Board</a> just for you, or go ahead and
                        create a new blank board above.{" "}
                        {showExampleLink ? (
                            <>
                                You may also check out the <a href={`/b/${exampleBoard.id}`}>Shared test board</a> if
                                you dare!
                            </>
                        ) : null}
                    </p>
                </div>
            ) : null}
        </span>
    )
}

const CreateBoardOptions = ({
    accessPolicy,
    sessionState,
    useCollaborativeEditing,
    serverConfig,
}: {
    accessPolicy: L.Atom<BoardAccessPolicy | undefined>
    sessionState: L.Property<UserSessionState>
    useCollaborativeEditing: L.Atom<boolean>
    serverConfig: L.Property<ServerConfig | null>
}) => {
    const s = useProperty(sessionState)
    const c = useProperty(serverConfig)
    const optInCollaborative = c?.crdt === "opt-in" || (c?.crdt === "opt-in-authenticated" && s.status === "logged-in")

    return (
        <>
            {optInCollaborative && <BoardCrdtModeSelector {...{ useCollaborativeEditing }} />}
            {s.status === "logged-in" ? (
                <BoardAccessPolicyEditor {...{ accessPolicy, user: s }} />
            ) : (
                <small className={styles.disclaimer}>
                    Anonymously created boards are accessible to anyone with a link. You may{" "}
                    <a onClick={signIn}>sign in</a> first in order to restrict access to your new board.
                </small>
            )}
        </>
    )
}

const CreateBoard = ({
    dispatch,
    sessionState,
    boardName,
    recentBoards,
    eventsFromServer,
    serverConfig,
}: {
    dispatch: Dispatch
    sessionState: L.Property<UserSessionState>
    boardName: L.Atom<string>
    recentBoards: RecentBoards
    eventsFromServer: L.EventStream<EventFromServer>
    serverConfig: L.Property<ServerConfig | null>
}) => {
    const scope = useScope()
    const { accessPolicy, useCollaborativeEditingAtom, useCollaborativeEditing } = useOnce(() => {
        const accessPolicy: L.Atom<BoardAccessPolicy | undefined> = L.atom(
            defaultAccessPolicy(sessionState.get(), false),
        )
        sessionState.pipe(L.changes, L.applyScope(scope)).forEach((s) => {
            accessPolicy.set(defaultAccessPolicy(s, false))
        })
        const useCollaborativeEditingAtom = L.atom(false)
        const useCollaborativeEditing = L.view(serverConfig, useCollaborativeEditingAtom, (c, u) =>
            c?.crdt === "true" ? true : c?.crdt === "false" ? false : u,
        )
        return { accessPolicy, useCollaborativeEditingAtom, useCollaborativeEditing }
    })
    const disabled = !useProperty(boardName)
    const hasRecentBoards = useProperty(recentBoards.recentboards).length > 0

    function onSubmit(e: Event) {
        e.preventDefault()
        const newBoard: BoardStub = {
            name: boardName.get(),
            id: uuid.v4(),
            accessPolicy: accessPolicy.get(),
            crdt: useCollaborativeEditing.get() ? CrdtEnabled : CrdtDisabled,
        }
        createBoardAndNavigate(newBoard, dispatch, eventsFromServer)
    }

    return (
        <form onSubmit={onSubmit} className={styles.createBoard}>
            <h2>{hasRecentBoards ? "Find or create a board" : "Create a board"}</h2>
            <div className={formRow.row}>
                <TextInput value={boardName} autoFocus={!IS_TOUCHSCREEN} placeholder="Enter board name" />
                <button id="create-board-button" data-test="create-board-submit" type="submit" disabled={disabled}>
                    Create
                </button>
            </div>
            {!disabled && (
                <CreateBoardOptions
                    {...{
                        accessPolicy,
                        sessionState,
                        useCollaborativeEditing: useCollaborativeEditingAtom,
                        serverConfig,
                    }}
                />
            )}
        </form>
    )
}
