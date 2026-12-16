import { BackIcon } from "../../components/Icons"
import { Link } from "../../components/Link"
import { cx } from "../../components/cx"
import styles from "./BackToAllBoardsLink.module.css"

export function BackToAllBoardsLink({ className }: { className?: string }) {
    return (
        <Link href="/" className={cx(styles.link, className)}>
            <span className={cx("icon", styles.icon)}>
                <BackIcon />
            </span>
            All boards
        </Link>
    )
}
