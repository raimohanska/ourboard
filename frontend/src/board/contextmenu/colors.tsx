import { h } from "harmaja"
import * as L from "lonna"
import { DEFAULT_NOTE_COLOR, NOTE_COLORS, TRANSPARENT } from "../../../../common/src/colors"
import { Color, Item, isColoredItem } from "../../../../common/src/domain"
import { SubmenuProps } from "./ContextMenuView"
import { cx } from "../../components/cx"
import styles from "./ContextMenuView.module.css"

export function colorsSubMenu({ board, focusedItems, dispatch }: SubmenuProps) {
    const coloredItems = L.view(focusedItems, (items) => items.items.filter(isColoredItem))
    const anyColored = L.view(coloredItems, (items) => items.length > 0)

    return L.view(anyColored, (anyColored) => {
        return !anyColored
            ? []
            : [
                  <div className={cx(styles.group, styles.colors)}>
                      {NOTE_COLORS.map((color) => {
                          return (
                              <span
                                  className={swatchClassName(color.name)}
                                  data-test={`color-${color.name}`}
                                  style={{ background: color.color === TRANSPARENT ? undefined : color.color }}
                                  onClick={() => setColor(color.color)}
                              />
                          )
                      })}
                      <span className={cx("icon", styles.swatch, styles.newColor)}>
                          <input
                              type="color"
                              onInput={(e) => setColor(e.target.value)}
                              value={itemColorOrDefault(focusedItems.get().items)}
                          />
                      </span>
                  </div>,
              ]
    })

    function setColor(color: Color) {
        const b = board.get()
        const updated = coloredItems.get().map((item) => ({ id: item.id, color }))
        dispatch({ action: "item.update", boardId: b.id, items: updated })
    }
}

export function swatchClassName(colorName: string) {
    return cx("icon", styles.swatch, (colorName === "white" || colorName === "transparent") && styles.checkered)
}

function itemColorOrDefault(items: Item[]) {
    const firstNoteWithColor = items.find(isColoredItem)
    if (!firstNoteWithColor) return DEFAULT_NOTE_COLOR
    return firstNoteWithColor.color
}
