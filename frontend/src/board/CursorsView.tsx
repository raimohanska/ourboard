import _ from "lodash"
import * as L from "lonna"
import { UserCursorPosition, UserSessionInfo } from "../../../common/src/domain"
import { Rect } from "../../../common/src/geometry"
import { cx } from "../components/cx"
import { memo, useListItems, useOnce, useProperty, useScope } from "../components/hooks"
import { CursorsStore } from "../store/cursors-store"
import styles from "./CursorsView.module.css"

export const CursorsView = ({
    sessions,
    cursors,
    viewRect,
}: {
    cursors: CursorsStore
    sessions: L.Property<UserSessionInfo[]>
    viewRect: L.Property<Rect>
}) => {
    const scope = useScope()
    const transition = useOnce(() => {
        const transitionFromCursorDelay = cursors.cursorDelay.pipe(
            L.changes,
            L.throttle(2000, scope),
            L.map((d) => {
                const t = (Math.min(d, 1000) / 1000).toFixed(1)
                return `all ${t}s, top ${t}s`
            }),
        )
        const transitionFromZoom = viewRect.pipe(
            L.changes,
            L.map(() => "none"),
        )
        return L.merge(transitionFromCursorDelay, transitionFromZoom).pipe(L.toProperty("none", scope))
    })
    const positions = useListItems(cursors.cursors, (c: UserCursorPosition) => c.sessionId)

    return (
        <>
            {positions.map(([sessionId, position]) => (
                <Cursor key={sessionId} {...{ sessionId, position, transition, viewRect, sessions }} />
            ))}
        </>
    )
}

const Cursor = memo(
    ({
        sessionId,
        position,
        transition,
        viewRect,
        sessions,
    }: {
        sessionId: string
        position: L.Property<UserCursorPosition>
        transition: L.Property<string>
        viewRect: L.Property<Rect>
        sessions: L.Property<UserSessionInfo[]>
    }) => {
        const scope = useScope()
        const { pos, stale } = useOnce(() => {
            const pos = position.pipe(L.skipDuplicates(_.isEqual), L.applyScope(scope))
            const changes = pos.pipe(L.changes)
            const stale = L.merge(
                changes.pipe(
                    L.debounce(1000),
                    L.map(() => true),
                ),
                changes.pipe(L.map(() => false)),
            ).pipe(L.toProperty(false, scope))
            return { pos, stale }
        })
        const p = useProperty(pos)
        const isStale = useProperty(stale)
        const currentTransition = useProperty(transition)
        const vr = useProperty(viewRect)
        const session = useProperty(sessions).find((s) => s.sessionId === sessionId)
        const x = _.clamp(p.x, vr.x, vr.x + vr.width - 1)
        const y = _.clamp(p.y, vr.y, vr.y + vr.height - 1)

        return (
            <span
                className={cx(styles.cursor, isStale && styles.stale)}
                style={{ transition: currentTransition, left: x + "em", top: y + "em" }}
            >
                <span className={styles.arrow} />
                <span className={styles.userInfo}>
                    {session && session.userType === "authenticated" ? <img src={session.picture} /> : null}
                    <span className={styles.name}>{session ? session.nickname : null}</span>
                </span>
            </span>
        )
    },
)
