import { Page, expect, test } from "@playwright/test"
import { sleep } from "../../../common/src/sleep"
import { BoardPage, navigateToBoard } from "../pages/BoardPage"
import { navigateToDashboard } from "../pages/DashboardPage"

async function loginAsTester(page: Page) {
    await test.step("Login as tester", async () => {
        await page.request.get("/test-callback")
    })
}

async function logout(page: Page) {
    await test.step("Logout", async () => {
        await page.request.get("/logout")
    })
}

// TODO: test changing accessPolicy through UI

test.describe("Board access policy", () => {
    test("Create restricted board using UI", async ({ page, browser }) => {
        await loginAsTester(page)
        await navigateToDashboard(page, browser)

        await test.step("Restrict access to a domain", async () => {
            await page.getByPlaceholder("Enter board name").fill("UI restricted board")
            await page.getByText("Restrict access to specific domains / email addresses").click()
            for (const domain of ["example.com", "removed.com"]) {
                await page.getByPlaceholder("Enter email or domain").fill(domain)
                await page.getByRole("button", { name: "Add" }).click()
            }
            await page
                .getByText("Allowing everyone with an email address ending in removed.com")
                .locator("..")
                .getByRole("button", { name: "Remove" })
                .click()
            await expect(page.getByText(/^Allowing/)).toHaveText([
                "Allowing everyone with an email address ending in example.com",
                "Allowing user ourboardtester@test.com (admin)",
            ])
        })

        const board = await test.step("Create board", async () => {
            await page.getByRole("button", { name: "Create" }).click()
            const board = BoardPage(page, browser)
            await board.assertBoardName("UI restricted board")
            return board
        })

        await test.step("Verify restricted access", async () => {
            await logout(page)
            await page.reload()
            await board.assertStatusMessage("This board is for authorized users only. Click here to sign in.")
        })
    })

    test("Create board with accessPolicy using API", async ({ page, browser }) => {
        await test.step("With empty accessPolicy", async () => {
            const board = await test.step("Create board and navigate", async () => {
                const response = await page.request.post("/api/v1/board", {
                    data: {
                        name: "API restricted board",
                        accessPolicy: {
                            allowList: [],
                        },
                    },
                })
                const { id } = await response.json()
                return await navigateToBoard(page, browser, id)
            })

            await test.step("Verify no UI access", async () => {
                await board.assertStatusMessage("This board is for authorized users only. Click here to sign in.")
                await loginAsTester(page)
                await page.reload()
                await board.assertStatusMessage("Sorry, access denied. Click here to sign in with another account.")
                await logout(page)
            })
        })

        await test.step("With non-empty accessPolicy", async () => {
            const board = await test.step("Create board and navigate", async () => {
                const response = await page.request.post("/api/v1/board", {
                    data: {
                        name: "API restricted board",
                        accessPolicy: {
                            allowList: [{ email: "ourboardtester@test.com" }],
                        },
                    },
                })
                const { id } = await response.json()
                return await navigateToBoard(page, browser, id)
            })

            await test.step("Verify restricted access", async () => {
                await board.assertStatusMessage("This board is for authorized users only. Click here to sign in.")

                await loginAsTester(page)

                await page.reload()
                await board.assertBoardName("API restricted board")
            })

            await test.step("Rename board through UI", async () => {
                await board.renameBoard("API restricted board renamed")
                await sleep(1000)
                await page.reload()
                await board.assertBoardName("API restricted board renamed")
            })

            await test.step("Verify restricted access", async () => {
                await logout(page)
                await page.reload()
                await board.assertStatusMessage("This board is for authorized users only. Click here to sign in.")
            })
        })
    })

    test("Create restricted board with public read access using API", async ({ page, browser }) => {
        const { id, accessToken } = await test.step("Create board and navigate", async () => {
            const response = await page.request.post("/api/v1/board", {
                data: {
                    name: "API board with public read",
                    accessPolicy: {
                        publicRead: true,
                        allowList: [{ email: "ourboardtester@test.com" }],
                    },
                    crdt: true,
                },
            })
            return await response.json()
        })

        await loginAsTester(page)
        const board = await navigateToBoard(page, browser, id)

        await test.step("Create content as authorized user", async () => {
            await board.assertBoardName("API board with public read")
            await board.createNoteWithText(100, 200, "Test note")
            await board.createArea(100, 400, "Test area with CRDT")
        })

        await test.step("Verify read-only access", async () => {
            await logout(page)
            await page.reload()
            await expect(board.getNote("Test note")).toBeVisible()
            await expect(board.getArea("Test area with CRDT")).toBeVisible()

            await board.changeItemText(board.getNote("Test note"), "Updated note", { readOnly: true })
            await board.changeItemText(board.getArea("Test area with CRDT"), "I should not be able to do this", {
                readOnly: true,
            })

            await expect(board.getArea("I should not be able to do this")).not.toBeVisible()
        })

        await test.step("Remove public read access", async () => {
            const newAccessPolicy = {
                allowList: [{ email: "ourboardtester@test.com" }],
                publicRead: false,
            }
            const response = await page.request.put(`/api/v1/board/${id}`, {
                data: {
                    name: "Updated board name",
                    accessPolicy: newAccessPolicy,
                },
                headers: {
                    API_TOKEN: accessToken,
                },
            })
            expect(response.status()).toEqual(200)

            await page.reload()
            await board.assertStatusMessage("This board is for authorized users only. Click here to sign in.")
        })
    })
})
