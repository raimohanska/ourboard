import { expect, test } from "@playwright/test"
import { navigateToBoard } from "../pages/BoardPage"
import { navigateToDashboard } from "../pages/DashboardPage"

test.describe("Dashboard", () => {
    test("Creating a new board", async ({ page, browser }) => {
        const dashboard = await navigateToDashboard(page, browser)
        const board = await dashboard.createNewBoard({ boardName: "My new board" })
        await board.assertBoardName("My new board")
        await board.goToDashBoard()

        await test.step("Do it again to make sure it works", async () => {
            await dashboard.createNewBoard({ boardName: "My new board" })
            await board.assertBoardName("My new board")
        })

        await test.step("Navigating to the new board by URL", async () => {
            const boardId = board.getBoardId()
            await board.goToDashBoard()
            await navigateToBoard(page, browser, boardId)
            await board.assertBoardName("My new board")
        })

        await test.step("Navigating to the new board from the dashboard", async () => {
            await board.goToDashBoard()
            await dashboard.goToBoard("My new board")
            await board.assertBoardName("My new board")
        })
    })
    test("Personal tutorial board", async ({ page, browser }) => {
        const dashboard = await navigateToDashboard(page, browser)
        const board = await dashboard.goToTutorialBoard()
        await board.assertBoardName("My personal tutorial board")
    })
})

test.describe("Dashboard on a touchscreen", () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })

    test("Keep the access policy controls within the viewport", async ({ page }) => {
        await page.request.get("/test-callback")
        await page.goto("/")
        await page.getByPlaceholder("Enter board name").fill("Restricted board")
        await page.getByText("Restrict access to specific domains / email addresses").click()
        const domain = page.getByPlaceholder("Enter email or domain")
        await domain.fill("example.com")
        const add = page.getByRole("button", { name: "Add", exact: true })
        await expect(domain).toBeInViewport({ ratio: 1 })
        await expect(add).toBeInViewport({ ratio: 1 })
        await add.click()
        await expect(page.getByText("Allowing everyone with an email address ending in example.com")).toBeVisible()
    })
})
