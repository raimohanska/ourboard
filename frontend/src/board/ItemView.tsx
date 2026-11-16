import * as L from "lonna"
import {
    AccessLevel,
    Board,
    Connection,
    getAlign,
    getHorizontalAlign,
    getItemBackground,
    getItemShape,
    getVerticalAlign,
    isContainer,
    isLocalUIEvent,
    isTextItem,
    Item,
    ItemType,
    TextItem,
} from "../../../common/src/domain"
import { BoardStore, Dispatch } from "../store/board-store"
import { BoardCoordinateHelper } from "./board-coordinates"
import { BoardFocus } from "./board-focus"
import { CollaborativeTextView } from "./CollaborativeTextView"
import { DragBorder } from "./DragBorder"
import { itemDragToMove } from "./item-dragmove"
import { itemSelectionHandler } from "./item-selection"
import { TextView } from "./TextView"
import { ToolController } from "./tool-selection"
import { itemZIndex } from "./zIndices"
import { VisibilityOffIcon } from "../components/Icons"
import { TRANSPARENT } from "../../../common/src/colors"
import { cx } from "../components/cx"
import { memo, useOnce, useProperty, useScope } from "../components/hooks"
import itemStyles from "./item.module.css"
import styles from "./ItemView.module.css"

type ItemViewProps = {
    board: L.Property<Board>
    accessLevel: L.Property<AccessLevel>
    id: string
    type: ItemType
    item: L.Property<Item>
    isLocked: L.Property<boolean>
    focus: L.Atom<BoardFocus>
    coordinateHelper: BoardCoordinateHelper
    latestConnection: L.Property<Connection | null>
    dispatch: Dispatch
    toolController: ToolController
    boardStore: BoardStore
}

export const ItemView = memo(
    ({
        board,
        accessLevel,
        id,
        type,
        item,
        isLocked,
        focus,
        coordinateHelper,
        latestConnection,
        dispatch,
        toolController,
        boardStore,
    }: ItemViewProps) => {
        const scope = useScope()
        const { element, ref, itemFocus, selected, onClick, onTouchStart, uiEvents, collaborative } = useOnce(() => {
            const element = L.atom<HTMLElement | null>(null)
            const drag = itemDragToMove(
                id,
                board,
                focus,
                toolController,
                coordinateHelper,
                latestConnection,
                dispatch,
                type === "container",
            )
            const ref = (el: HTMLElement | null) => {
                if (!el) return
                drag(el)
                element.set(el)
            }
            const itemNow = item.get()
            return {
                element,
                ref,
                ...itemSelectionHandler(
                    id,
                    type,
                    focus,
                    toolController,
                    board,
                    coordinateHelper,
                    latestConnection,
                    dispatch,
                ),
                uiEvents: boardStore.events.pipe(L.filter(isLocalUIEvent), L.applyScope(scope)),
                collaborative: isTextItem(itemNow) && !!itemNow.crdt,
            }
        })
        const i = useProperty(item)
        const locked = useProperty(isLocked)
        const isSelected = useProperty(selected)
        const editing = useProperty(itemFocus) === "editing"
        const shape = getItemShape(i)
        const background = getItemBackground(i)
        const backgroundName = background.toLowerCase()
        const textClassName = cx(type === "container" && styles.containerText)

        return (
            <span
                title={locked ? "Item is selected by another user" : ""}
                ref={ref}
                data-itemid={id}
                data-test={`item-${type}`}
                data-selected={isSelected}
                data-locked={locked}
                draggable={!editing}
                onClick={onClick}
                onTouchStart={onTouchStart}
                className={cx(
                    itemStyles.item,
                    styles[type],
                    (backgroundName === "none" || backgroundName === TRANSPARENT) && styles.transparent,
                )}
                style={{
                    top: 0,
                    left: 0,
                    height: i.height + "em",
                    width: i.width + "em",
                    transform: `translate(${i.x}em, ${i.y}em)`,
                    zIndex: itemZIndex(i),
                    position: "absolute",
                    padding: itemPadding(i),
                    justifyContent: getJustifyContent(i),
                    alignItems: getAlignItems(i),
                    textAlign: getTextAlign(i),
                }}
            >
                <span
                    className={cx(
                        styles.shape,
                        shape === "round" && styles.round,
                        shape === "diamond" && styles.diamond,
                    )}
                    data-test="item-shape"
                    style={{ background }}
                />

                {collaborative ? (
                    <CollaborativeTextView
                        className={textClassName}
                        item={item as L.Property<TextItem>}
                        board={board}
                        id={id}
                        accessLevel={accessLevel}
                        focus={focus}
                        itemFocus={itemFocus}
                        crdtStore={boardStore.crdtStore}
                        isLocked={isLocked}
                        uiEvents={uiEvents}
                    />
                ) : (
                    <TextView
                        className={textClassName}
                        id={id}
                        item={item as L.Property<TextItem>}
                        dispatch={dispatch}
                        board={board}
                        toolController={toolController}
                        accessLevel={accessLevel}
                        focus={focus}
                        itemFocus={itemFocus}
                        coordinateHelper={coordinateHelper}
                        element={element}
                    />
                )}

                {isContainer(i) && i.contentsHidden && (
                    <div className={styles.hiddenContentsIndicator}>
                        <VisibilityOffIcon />
                    </div>
                )}

                {type === "container" && (
                    <DragBorder
                        {...{ id, board, toolController, coordinateHelper, latestConnection, focus, dispatch }}
                    />
                )}
            </span>
        )
    },
)

function itemPadding(i: Item) {
    if (i.type !== "note") return undefined

    const shape = getItemShape(i)
    return shape === "diamond"
        ? `${i.width / 4}em`
        : shape === "round"
          ? `${i.width / 8}em`
          : shape === "square" || shape === "rect"
            ? `${(i.fontSize || 1) / 3}em`
            : undefined
}

export function getJustifyContent(item: Item) {
    if (isTextItem(item)) {
        switch (getHorizontalAlign(getAlign(item))) {
            case "left":
                return "flex-start"
            case "center":
                return "center"
            case "right":
                return "flex-end"
        }
    }
    return null
}

export function getAlignItems(item: Item) {
    if (isTextItem(item)) {
        switch (getVerticalAlign(getAlign(item))) {
            case "top":
                return "flex-start"
            case "middle":
                return "center"
            case "bottom":
                return "flex-end"
        }
    }
    return null
}

function getTextAlign(item: Item) {
    if (isTextItem(item)) {
        return getHorizontalAlign(getAlign(item))
    }
    return null
}
