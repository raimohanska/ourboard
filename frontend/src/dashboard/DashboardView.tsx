import { Fragment, h, ListView } from "harmaja"
import { getNavigator, Link } from "harmaja-router"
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
import { BOARD_PATH, createBoardAndNavigate, Routes } from "../board-navigation"
import { localStorageAtom } from "../board/local-storage-atom"
import { IS_TOUCHSCREEN } from "../board/touchScreen"
import { BoardAccessPolicyEditor } from "../components/BoardAccessPolicyEditor"
import { BoardCrdtModeSelector } from "../components/BoardCrdtModeSelector"
import { TextInput } from "../components/components"
import { cx } from "../components/cx"
import formRow from "../components/formRow.module.css"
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
    const boardName = L.atom("")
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
                    {L.view(sessionState, (user) => {
                        switch (user.status) {
                            case "logged-in":
                                return (
                                    <>
                                        <span title={user.email}>{user.name}</span>
                                        <a onClick={signOut}>Sign out</a>
                                    </>
                                )
                            default:
                                if (canLogin(user)) {
                                    return <a onClick={signIn}>Sign in</a>
                                } else {
                                    return null
                                }
                        }
                    })}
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

const RecentBoardsView = ({ recentBoards, boardName }: { recentBoards: RecentBoards; boardName: L.Atom<string> }) => {
    const defaultLimit = 25
    const filter = boardName
    const filtered = L.view(filter, (f) => !!f)
    const edit = L.atom(false)
    const limit = localStorageAtom("recentBoards.limit", defaultLimit)

    const sort = localStorageAtom<"recent-first" | "alphabetical">("recentBoards.sort", "recent-first")

    const matchingBoards = L.view(recentBoards.recentboards, filter, (bs, f) =>
        bs.filter((b) => b.name.toLowerCase().includes(f.toLowerCase())),
    )
    const boardsToShow = L.view(matchingBoards, limit, sort, filter, (bs, l, s) =>
        R.pipe(
            R.sortWith([R.descend(R.prop("opened"))]),
            (bs: RecentBoard[]) => bs.slice(0, l),
            R.sortWith([s === "alphabetical" ? R.ascend((b) => b.name.toLowerCase()) : R.descend(R.prop("opened"))]),
        )(bs),
    )
    const moreBoards = L.view(limit, matchingBoards, (l, bs) => bs.length - l)
    const aLot = 7
    const lotsOfShownBoards = L.view(matchingBoards, (bs) => bs.length >= aLot)
    return (
        <div>
            {L.view(
                matchingBoards,
                (recent) => recent.length === 0,
                (empty) =>
                    empty ? null : (
                        <div
                            className={L.view(edit, filtered, (e, f) => cx(e && styles.editing, f && styles.filtered))}
                            data-test="recent-boards"
                        >
                            <h2>
                                {L.view(filter, (f) =>
                                    f === "" ? "Your recent boards" : "Found in your recent boards",
                                )}
                                {IS_TOUCHSCREEN && (
                                    <a className={styles.editToggle} onClick={() => edit.modify((e) => !e)}>
                                        {L.view(edit, (e) => (e ? "done" : "edit"))}
                                    </a>
                                )}
                            </h2>
                            <ul className={styles.boardList}>
                                <ListView
                                    observable={boardsToShow}
                                    getKey={(b) => b.id}
                                    renderItem={(b) => (
                                        <li className={styles.recentBoard}>
                                            <Link<Routes> route={BOARD_PATH} boardId={b.id}>
                                                {b.name}
                                            </Link>
                                            <a
                                                className={styles.remove}
                                                onClick={() => recentBoards.removeRecentBoard(b)}
                                            >
                                                remove
                                            </a>
                                        </li>
                                    )}
                                />
                            </ul>
                            {
                                <div className={styles.viewOptions}>
                                    {L.view(moreBoards, limit, (c, l) =>
                                        c > 0 ? (
                                            <a
                                                href="#"
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    limit.set(Number.MAX_SAFE_INTEGER)
                                                }}
                                            >
                                                Show {moreBoards} more
                                            </a>
                                        ) : l === defaultLimit ? null : (
                                            <a
                                                href="#"
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    limit.set(defaultLimit)
                                                }}
                                            >
                                                Show less
                                            </a>
                                        ),
                                    )}
                                    {L.view(sort, lotsOfShownBoards, (s, show) =>
                                        show ? (
                                            s === "alphabetical" ? (
                                                <a
                                                    href="#"
                                                    onClick={(e) => {
                                                        e.preventDefault()
                                                        sort.set("recent-first")
                                                    }}
                                                >
                                                    Show recent first
                                                </a>
                                            ) : (
                                                <a
                                                    href="#"
                                                    onClick={(e) => {
                                                        e.preventDefault()
                                                        sort.set("alphabetical")
                                                    }}
                                                >
                                                    Sort alphabetically
                                                </a>
                                            )
                                        ) : null,
                                    )}
                                </div>
                            }
                        </div>
                    ),
            )}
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
    const navigator = getNavigator<Routes>()
    function createTutorial() {
        createBoardAndNavigate(
            {
                id: uuid.v4(),
                name: "My personal tutorial board",
                templateId: "tutorial",
                accessPolicy: defaultAccessPolicy(sessionState.get(), false),
            },
            dispatch,
            navigator,
            eventsFromServer,
        )
    }
    const showExampleLink = L.view(recentBoards.recentboards, (boards) => !boards.some((b) => b.id === exampleBoard.id))
    return (
        <span>
            {L.view(
                recentBoards.recentboards,
                (recent) => recent.length < 3 && !recent.some((b) => b.name.toLowerCase().includes("tutorial")),
                (empty) =>
                    empty ? (
                        <div>
                            <h2>Welcome to OurBoard!</h2>
                            <p>
                                Let us create a <a onClick={createTutorial}>Tutorial Board</a> just for you, or go ahead
                                and create a new blank board above.{" "}
                                {L.view(showExampleLink, (s) =>
                                    s ? (
                                        <>
                                            You may also check out the{" "}
                                            <a href={`/b/${exampleBoard.id}`}>Shared test board</a> if you dare!
                                        </>
                                    ) : null,
                                )}
                            </p>
                        </div>
                    ) : null,
            )}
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
    const optInCollaborative = L.view(
        sessionState,
        serverConfig,
        (s, c) => c?.crdt === "opt-in" || (c?.crdt === "opt-in-authenticated" && s.status === "logged-in"),
    )

    return (
        <>
            {L.view(optInCollaborative, (optIn) => optIn && <BoardCrdtModeSelector {...{ useCollaborativeEditing }} />)}
            {L.view(sessionState, (s) =>
                s.status === "logged-in" ? (
                    <BoardAccessPolicyEditor {...{ accessPolicy, user: s }} />
                ) : (
                    <small className={styles.disclaimer}>
                        Anonymously created boards are accessible to anyone with a link. You may{" "}
                        <a onClick={signIn}>sign in</a> first in order to restrict access to your new board.
                    </small>
                ),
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
    const disabled = L.view(boardName, (n) => !n)
    const navigator = getNavigator<Routes>()
    const accessPolicy: L.Atom<BoardAccessPolicy | undefined> = L.atom(defaultAccessPolicy(sessionState.get(), false))
    sessionState.onChange((s) => {
        accessPolicy.set(defaultAccessPolicy(s, false))
    })
    const hasRecentBoards = L.view(recentBoards.recentboards, (bs) => bs.length > 0)
    const useCollaborativeEditingAtom = L.atom(false)
    const useCollaborativeEditing = L.view(serverConfig, useCollaborativeEditingAtom, (c, u) =>
        c?.crdt === "true" ? true : c?.crdt === "false" ? false : u,
    )

    function onSubmit(e: JSX.FormEvent) {
        e.preventDefault()
        const newBoard: BoardStub = {
            name: boardName.get(),
            id: uuid.v4(),
            accessPolicy: accessPolicy.get(),
            crdt: useCollaborativeEditing.get() ? CrdtEnabled : CrdtDisabled,
        }
        createBoardAndNavigate(newBoard, dispatch, navigator, eventsFromServer)
    }

    return (
        <form onSubmit={onSubmit} className={styles.createBoard}>
            <h2>{L.view(hasRecentBoards, (has) => (has ? "Find or create a board" : "Create a board"))}</h2>
            <div className={formRow.row}>
                <TextInput value={boardName} autoFocus={!IS_TOUCHSCREEN} placeholder="Enter board name" />
                <button id="create-board-button" data-test="create-board-submit" type="submit" disabled={disabled}>
                    Create
                </button>
            </div>
            {L.view(
                disabled,
                (d) =>
                    !d && (
                        <CreateBoardOptions
                            {...{
                                accessPolicy,
                                sessionState,
                                useCollaborativeEditing: useCollaborativeEditingAtom,
                                serverConfig,
                            }}
                        />
                    ),
            )}
        </form>
    )
}
