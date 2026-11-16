import * as L from "lonna"
import { match } from "path-to-regexp"
import { Board, BoardStub, EventFromServer } from "../../common/src/domain"
import { Dispatch } from "./store/server-connection"

export type Page = { page: "Dashboard" } | { page: "Board"; boardId: string } | { page: "NotFound" }

const matchBoardPath = match<{ boardId: string }>("/b/:boardId", { decode: decodeURIComponent })

function pageAt(path: string): Page {
    if (path === "/") return { page: "Dashboard" }
    const board = matchBoardPath(path)
    if (board) return { page: "Board", boardId: board.params.boardId }
    return { page: "NotFound" }
}

const page = L.atom(pageAt(location.pathname))
window.addEventListener("popstate", () => page.set(pageAt(location.pathname)))

export const currentPage: L.Property<Page> = page

export function navigate(path: string) {
    history.pushState({}, "", path)
    page.set(pageAt(path))
}

export function boardPath(boardId: string) {
    return `/b/${encodeURIComponent(boardId)}`
}

export function BoardNavigation() {
    const nicknameFromURL = new URLSearchParams(location.search).get("nickname")
    if (nicknameFromURL) {
        localStorage.nickname = nicknameFromURL
        const search = new URLSearchParams(location.search)
        search.delete("nickname")
        document.location.search = search.toString()
    }

    const boardId = L.view(currentPage, (p) => (p.page === "Board" ? p.boardId : undefined))

    return {
        boardId,
        page: currentPage,
    }
}

export function createBoardAndNavigate(
    newBoard: Board | BoardStub,
    dispatch: Dispatch,
    serverEvents: L.EventStream<EventFromServer>,
) {
    dispatch({ action: "board.add", payload: newBoard })
    serverEvents.forEach((e) => {
        if (e.action === "board.add.ack") navigate(boardPath(newBoard.id))
    })
}
