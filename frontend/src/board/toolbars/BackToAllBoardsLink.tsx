import { h } from "harmaja"
import { Link } from "harmaja-router"
import { Routes } from "../../board-navigation"
import { BackIcon } from "../../components/Icons"
import { cx } from "../../components/cx"
import styles from "./BackToAllBoardsLink.module.css"

export function BackToAllBoardsLink({ className }: { className?: string }) {
    return (
        <Link<Routes> href="/" className={cx(styles.link, className)}>
            <span className={cx("icon", styles.icon)}>
                <BackIcon />
            </span>
            All boards
        </Link>
    )
}
