/** Joins class names, skipping falsy ones: `cx(styles.tool, active && styles.active)` */
export function cx(...classNames: (string | false | null | undefined)[]): string {
    return classNames.filter(Boolean).join(" ")
}
