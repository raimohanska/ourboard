import _ from "lodash"
import * as L from "lonna"
import { render } from "preact"
import { Board, EventFromServer, ServerConfig } from "../../common/src/domain"
import "./style/index.css"
import { isNotNull } from "../../common/src/isNotNull"
import { BoardNavigation } from "./board-navigation"
import { BoardView } from "./board/BoardView"
import { IS_TOUCHSCREEN } from "./board/touchScreen"
import { useOnce, useProperty, useScope } from "./components/hooks"
import { DashboardView } from "./dashboard/DashboardView"
import { isEmbedded } from "./embedding"
import { assetStore } from "./store/asset-store"
import boardLocalStore from "./store/board-local-store"
import { BoardState, BoardStore } from "./store/board-store"
import { CursorsStore } from "./store/cursors-store"
import { RecentBoards } from "./store/recent-boards"
import { BrowserSideServerConnection } from "./store/server-connection"
import { UserSessionStore } from "./store/user-session-store"

const App = () => {
    const scope = useScope()
    const app = useOnce(() => {
        const { boardId, page } = BoardNavigation()
        const connection = BrowserSideServerConnection(boardId)
        const sessionStore = UserSessionStore(connection, localStorage)
        const boardStore = BoardStore(boardId, connection, sessionStore.sessionState, boardLocalStore)
        const cursorsStore = CursorsStore(connection, sessionStore)
        const recentBoards = RecentBoards(connection, sessionStore)
        const assets = assetStore(connection, L.view(boardStore.state, "board"), boardStore.events)
        const title = L.view(boardStore.state, (s) =>
            s.board && s.board.name ? `${s.board.name} - OurBoard` : "OurBoard",
        )
        title.forEach((t) => {
            document.title = t
        })
        const serverConfig = connection.bufferedServerEvents
            .pipe(L.scan<EventFromServer, ServerConfig | null>(null, (c, e) => (e.action === "server.config" ? e : c)))
            .applyScope(scope)

        boardStore.state
            .pipe(
                L.changes,
                L.map((s: BoardState) => (s.status === "online" ? s.board : undefined)),
                L.filter(isNotNull),
                L.map((b: Board) => ({ id: b.id, name: b.name })),
                L.skipDuplicates(_.isEqual),
            )
            .forEach(recentBoards.storeRecentBoard)

        return {
            page,
            hasBoard: L.view(boardStore.state, (s) => s.board !== undefined),
            connection,
            sessionStore,
            boardStore,
            cursorsStore,
            recentBoards,
            assets,
            serverConfig,
        }
    })
    const page = useProperty(app.page)
    const hasBoard = useProperty(app.hasBoard)

    return (
        <div data-touch={IS_TOUCHSCREEN} data-embedded={isEmbedded()}>
            {page.page === "Board" ? (
                hasBoard ? (
                    <BoardView
                        key={page.boardId}
                        {...{
                            boardId: page.boardId,
                            cursors: app.cursorsStore,
                            assets: app.assets,
                            boardStore: app.boardStore,
                            sessionState: app.sessionStore.sessionState,
                            dispatch: app.boardStore.dispatch,
                        }}
                    />
                ) : null
            ) : (
                <DashboardView
                    {...{
                        dispatch: app.boardStore.dispatch,
                        sessionState: app.sessionStore.sessionState,
                        recentBoards: app.recentBoards,
                        eventsFromServer: app.connection.bufferedServerEvents,
                        serverConfig: app.serverConfig,
                    }}
                />
            )}
        </div>
    )
}

const root = document.getElementById("root")
if (!root) throw Error("Missing #root element")
render(<App />, root)
