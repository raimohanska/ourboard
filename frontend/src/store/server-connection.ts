import * as L from "lonna"
import { globalScope } from "lonna"
import { CURSORS_ONLY, addOrReplaceEvent } from "../../../common/src/action-folding"
import { EventFromServer, EventWrapper, UIEvent } from "../../../common/src/domain"
import { sleep } from "../../../common/src/sleep"

export type Dispatch = (e: UIEvent) => void

export interface BoardWindow extends Window {
    forceOffline?: L.Atom<boolean>
}

const SERVER_EVENTS_BUFFERING_MILLIS = 20

export type ServerConnection = ReturnType<typeof GenericServerConnection>

export type ConnectionStatus = "connecting" | "connected" | "sleeping" | "reconnecting" | "offline"

export function getWebSocketRootUrl() {
    const WS_PROTOCOL = location.protocol === "http:" ? "ws:" : "wss:"
    return `${WS_PROTOCOL}//${location.host}`
}

export function BrowserSideServerConnection(boardId: L.Property<string | undefined>) {
    const documentHidden = L.fromEvent(document, "visibilitychange").pipe(
        L.toStatelessProperty(() => document.hidden || false),
    )

    const socketAddress = L.view(boardId, (id) =>
        id ? `${getWebSocketRootUrl()}/socket/board/${id}` : `${getWebSocketRootUrl()}/socket/lobby`,
    )

    //const root = "wss://www.ourboard.io"
    //const root = "ws://localhost:1339"
    return GenericServerConnection(socketAddress, documentHidden, (s) => new WebSocket(s))
}

type ClientSocket = Pick<WebSocket, "addEventListener" | "send" | "close">

export function GenericServerConnection(
    initialSocketAddress: L.Property<string>,
    documentHidden: L.Property<boolean>,
    createSocket: (address: string) => ClientSocket,
) {
    const serverEvents = L.bus<EventFromServer>()
    const bufferedServerEvents = serverEvents.pipe(
        L.bufferWithTime(SERVER_EVENTS_BUFFERING_MILLIS),
        L.flatMap((events) => {
            return L.fromArray(
                events.reduce((folded, next) => addOrReplaceEvent(next, folded, CURSORS_ONLY), [] as EventFromServer[]),
            )
        }, globalScope),
    )

    const connectionStatus = L.atom<ConnectionStatus>("connecting")
    const forceOffline = L.atom<boolean>(false)
    let currentSocketAddress: string | undefined = undefined
    let socket: ClientSocket | null = null
    initialSocketAddress.forEach((newAddress) => {
        currentSocketAddress = newAddress
        newSocket()
    })

    setInterval(() => {
        if (documentHidden.get() && connectionStatus.get() === "connected" && socket) {
            console.log("Document hidden, closing socket")
            connectionStatus.set("sleeping")
            socket.close()
        } else {
            send({ action: "ping" })
        }
    }, 30000)

    documentHidden.onChange((hidden) => {
        if (!hidden && connectionStatus.get() === "sleeping" && !forceOffline.get()) {
            console.log("Document shown, reconnecting.")
            newSocket()
        }
    })

    function initSocket() {
        if (forceOffline.get() || currentSocketAddress === undefined) {
            return null
        }
        connectionStatus.set("connecting")
        console.log("Connecting to " + currentSocketAddress)
        const ws = createSocket(currentSocketAddress)
        ws.addEventListener("error", () => {
            if (ws === socket) {
                console.error("Web socket error")
                void reconnect()
            }
        })
        ws.addEventListener("open", () => {
            console.log("Socket connected")
            connectionStatus.set("connected")
        })
        ws.addEventListener("message", (str) => {
            const event = JSON.parse(str.data) as EventFromServer
            if (event.action === "board.join.denied" && event.reason === "redirect") {
                currentSocketAddress = event.wsAddress
                newSocket()
            } else {
                serverEvents.push(event)
            }
        })

        ws.addEventListener("close", () => {
            if (ws === socket) {
                console.log("Socket disconnected")
                void reconnect()
            }
        })

        forceOffline.pipe(L.changes, L.take(1)).forEach((f) => {
            if (f) ws.close()
        })
        return ws

        async function reconnect() {
            if (forceOffline.get()) {
                connectionStatus.set("offline")
            } else if (documentHidden.get()) {
                connectionStatus.set("sleeping")
            } else {
                connectionStatus.set("reconnecting")
                await sleep(1000)
                if (ws === socket) {
                    console.log("reconnecting...")
                    newSocket()
                }
            }
        }
    }

    function newSocket() {
        socket?.close()
        socket = initSocket()
    }

    forceOffline.pipe(L.changes).forEach((f) => {
        if (!f) newSocket()
    })

    function send(e: UIEvent | EventWrapper) {
        //console.log("Sending", e)
        let wrapper: EventWrapper
        if ("action" in e) {
            sentUIEvents.push(e)
            wrapper = { events: [e] }
        } else {
            wrapper = e
        }
        try {
            socket?.send(JSON.stringify(wrapper))
        } catch (e) {
            console.error("Failed to send", e) // TODO
        }
    }
    const sentUIEvents = L.bus<UIEvent>()
    if (typeof window !== "undefined") {
        const boardWindow: BoardWindow = window
        boardWindow.forceOffline = forceOffline
    }

    return {
        send,
        bufferedServerEvents,
        sentUIEvents: sentUIEvents as L.EventStream<UIEvent>,
        connected: L.view(connectionStatus, (s) => s === "connected"),
        newSocket,
    }
}
