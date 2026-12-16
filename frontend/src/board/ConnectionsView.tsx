import { Bezier } from "bezier-js"
import * as L from "lonna"
import { findAttachmentLocation, resolveItemEndpoint } from "../../../common/src/connection-utils"
import {
    AttachmentLocation,
    Board,
    Connection,
    ConnectionEndPoint,
    ConnectionEndStyle,
    isDirectedItemEndPoint,
    Item,
    Point,
} from "../../../common/src/domain"
import { cx } from "../components/cx"
import { memo, useListItems, useOnce, useProperty } from "../components/hooks"
import { Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus, getSelectedConnectionIds } from "./board-focus"
import { existingConnectionHandler } from "./item-connect"
import { Z_CONNECTIONS } from "./zIndices"
import styles from "./ConnectionsView.module.css"

type PopulatedConnection = Omit<Connection, "from" | "to"> & {
    from: AttachmentLocation
    to: AttachmentLocation
    selected: boolean
}

type ConnectionNodeProps = {
    id: string
    node: AttachmentLocation
    type: "to" | "from" | "control"
    style: ConnectionEndStyle
    selected: boolean
}

export const ConnectionsView = ({
    board,
    dispatch,
    zoom,
    coordinateHelper,
    focus,
}: {
    board: L.Property<Board>
    dispatch: Dispatch
    zoom: L.Property<BoardZoom>
    coordinateHelper: BoardCoordinateHelper
    focus: L.Atom<BoardFocus>
}) => {
    const { connectionsWithItemsPopulated, connectionNodes, boardWidth, boardHeight } = useOnce(() => {
        // Item position might change but connection doesn't -- need to rerender connections anyway
        // Connection objects normally only hold the ID to the "from" and "to" items
        // This populates the actual object in place of the ID

        function determineAttachmenLocation(
            e: ConnectionEndPoint,
            control: Point,
            is: Record<string, Item>,
        ): AttachmentLocation {
            if (isDirectedItemEndPoint(e)) {
                return findAttachmentLocation(resolveItemEndpoint(e, is), e.side)
            }
            const fromItem: Point = resolveEndpoint(e, is)
            // Support legacy routing (side not fixed)
            return findNearestAttachmentLocationForConnectionNode(fromItem, control)
        }
        const connectionsWithItemsPopulated: L.Property<PopulatedConnection[]> = L.view(
            L.view(board, (b) => ({ is: b.items, cs: b.connections })),
            focus,
            L.view(zoom, "zoom"),
            ({ is, cs }, f, _z) => {
                return cs
                    .filter((c) => !c.hidden)
                    .map((c) => {
                        const fromItem: Point = resolveEndpoint(c.from, is)
                        const toItemOrPoint = resolveEndpoint(c.to, is)
                        const firstControlPoint = c.controlPoints[0] || fromItem
                        const lastControlPoint = c.controlPoints[c.controlPoints.length - 1] || toItemOrPoint
                        return {
                            ...c,
                            from: determineAttachmenLocation(c.from, firstControlPoint, is),
                            to: determineAttachmenLocation(c.to, lastControlPoint, is),
                            selected: getSelectedConnectionIds(f).has(c.id),
                        }
                    })
            },
        )

        // We want to render round draggable nodes at the end of edges (paths),
        // But SVG elements are not draggable by default, so get a flat list of
        // nodes and render them as regular HTML elements
        const connectionNodes: L.Property<ConnectionNodeProps[]> = L.view(connectionsWithItemsPopulated, (cs) =>
            cs.flatMap((c) => [
                { id: c.id, type: "from" as const, node: c.from, selected: c.selected, style: c.fromStyle },
                { id: c.id, type: "to" as const, node: c.to, selected: c.selected, style: c.toStyle },
                ...c.controlPoints.map((cp) => ({
                    id: c.id,
                    type: "control" as const,
                    node: { point: cp, side: "none" as const },
                    selected: c.selected,
                    style: c.pointStyle,
                })),
            ]),
        )
        return {
            connectionsWithItemsPopulated,
            connectionNodes,
            boardWidth: L.view(board, (b) => b.width),
            boardHeight: L.view(board, (b) => b.height),
        }
    })
    const nodes = useListItems(connectionNodes, (c) => c.id + c.type)
    const connections = useListItems(connectionsWithItemsPopulated, (c) => c.id)
    const width = useProperty(boardWidth)
    const height = useProperty(boardHeight)

    return (
        <>
            {nodes.map(([key, node]) => (
                <ConnectionNode
                    key={key}
                    {...{ node, connections: connectionsWithItemsPopulated, coordinateHelper, board, dispatch, focus }}
                />
            ))}
            <svg
                style={{
                    width: width + "em",
                    height: height + "em",
                    position: "absolute",
                    top: 0,
                    left: 0,
                    pointerEvents: "none",
                    zIndex: Z_CONNECTIONS,
                }}
            >
                {connections.map(([key, connection]) => (
                    <ConnectionPath key={key} {...{ connection, coordinateHelper }} />
                ))}
            </svg>
        </>
    )
}

const ConnectionPath = memo(
    ({
        connection,
        coordinateHelper,
    }: {
        connection: L.Property<PopulatedConnection>
        coordinateHelper: BoardCoordinateHelper
    }) => {
        const { from, to, controlPoints, selected } = useProperty(connection)
        const curve = quadraticCurveSVGPath(
            {
                x: coordinateHelper.emToBoardPx(from.point.x),
                y: coordinateHelper.emToBoardPx(from.point.y),
            },
            {
                x: coordinateHelper.emToBoardPx(to.point.x),
                y: coordinateHelper.emToBoardPx(to.point.y),
            },
            controlPoints.map((cp) => ({
                x: coordinateHelper.emToBoardPx(cp.x),
                y: coordinateHelper.emToBoardPx(cp.y),
            })),
        )
        return (
            <g>
                <path className={cx(styles.connection, selected && styles.selected)} d={curve}></path>
            </g>
        )
    },
)

const ConnectionNode = memo(
    ({
        node,
        connections,
        coordinateHelper,
        board,
        dispatch,
        focus,
    }: {
        node: L.Property<ConnectionNodeProps>
        connections: L.Property<PopulatedConnection[]>
        coordinateHelper: BoardCoordinateHelper
        board: L.Property<Board>
        dispatch: Dispatch
        focus: L.Atom<BoardFocus>
    }) => {
        const ref = useOnce(() => (el: HTMLDivElement | null) => {
            if (!el) return
            const { id, type } = node.get()
            existingConnectionHandler(el, id, type, coordinateHelper, board, dispatch)
        })
        const cn = useProperty(node)
        const angle = arrowAngle(cn, connections.get())

        const selectThisConnection = (e: MouseEvent) => {
            const id = node.get().id
            const f = focus.get()
            if (e.shiftKey && f.status === "selected") {
                focus.set({ ...f, connectionIds: toggleInSet(id, f.connectionIds) })
            } else {
                focus.set({ status: "selected", connectionIds: new Set([id]), itemIds: emptySet() })
            }
        }

        return (
            <div
                ref={ref}
                draggable={true}
                onClick={selectThisConnection}
                onDragStart={selectThisConnection}
                style={{
                    top: `${cn.node.point.y}em`,
                    left: `${cn.node.point.x}em`,
                    zIndex: Z_CONNECTIONS + 1,
                }}
                className={styles.grabber}
            >
                <div
                    id={`connection-${cn.id}-${cn.type}`}
                    className={cx(
                        styles.node,
                        cn.style === "black-dot" && styles.blackDot,
                        cn.style === "arrow" && styles.arrow,
                        cn.selected && styles.highlight,
                    )}
                    style={{ transform: angle !== null ? `rotate(${angle}deg)` : undefined }}
                ></div>
            </div>
        )
    },
)

function arrowAngle(cn: ConnectionNodeProps, connections: PopulatedConnection[]) {
    if (cn.style !== "arrow" || cn.type === "control") return null
    const conn = connections.find((c) => c.id === cn.id)
    if (!conn) {
        return null
    }
    const [thisEnd, otherEnd] = cn.type === "from" ? [conn.from, conn.to] : [conn.to, conn.from]
    const bez = Bezier.quadraticFromPoints(
        otherEnd.point,
        getControlPoint(otherEnd.point, thisEnd.point, conn.controlPoints),
        thisEnd.point,
    )
    const derivative = bez.derivative(1) // tangent vector at the very end of the curve
    const angleInDegrees =
        ((Math.atan2(derivative.y, derivative.x) - Math.atan2(0, Math.abs(derivative.x))) * 180) / Math.PI
    return Math.round(angleInDegrees)
}

import { findNearestAttachmentLocationForConnectionNode, resolveEndpoint } from "../../../common/src/connection-utils"
import { emptySet, toggleInSet } from "../../../common/src/sets"
import { BoardZoom } from "./board-scroll-and-zoom"

function quadraticCurveSVGPath(from: Point, to: Point, controlPoints: Point[]) {
    if (!controlPoints.length) {
        // fallback if no control points: straight line
        const midPoint = getControlPoint(from, to, controlPoints)
        return "M" + from.x + " " + from.y + " Q " + midPoint.x + " " + midPoint.y + " " + to.x + " " + to.y
    } else {
        const peakPointOfCurve = controlPoints[0]
        const bez = Bezier.quadraticFromPoints(from, peakPointOfCurve, to)
        return bez
            .getLUT()
            .reduce(
                (acc: string, p: Point, i: number) => (i === 0 ? acc + `M ${p.x} ${p.y}` : acc + `L ${p.x} ${p.y}`),
                "",
            )
    }
}

function getControlPoint(from: Point, to: Point, controlPoints: Point[]) {
    if (controlPoints.length > 0) return controlPoints[0]
    // fallback if no control points: midpoint
    return { x: (to.x + from.x) * 0.5, y: (to.y + from.y) * 0.5 }
}
