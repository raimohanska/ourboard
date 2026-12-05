import * as L from "lonna"
import { afterEach, expect, it, vi } from "vitest"
import { AppEvent, EventFromServer, newBoard, UIEvent } from "../../../common/src/domain"
import { assetStore } from "./asset-store"

afterEach(() => {
    vi.unstubAllGlobals()
})

it("uploads each file to its own signed URL when responses arrive in reverse order", async () => {
    vi.stubGlobal(
        "FileReader",
        class extends EventTarget {
            result = ""
            async readAsDataURL(file: File) {
                this.result = "data:text/plain," + (await file.text())
                this.dispatchEvent(new Event("loadend"))
            }
        },
    )
    vi.stubGlobal(
        "Image",
        class {
            onerror = () => {}
            set src(_url: string) {
                this.onerror()
            }
        },
    )
    const put = vi.fn().mockResolvedValue(new Response())
    vi.stubGlobal("fetch", put)

    const events = L.bus<AppEvent>()
    const connection = {
        send: vi.fn(),
        bufferedServerEvents: L.bus<EventFromServer>(),
        sentUIEvents: L.bus<UIEvent>(),
        connected: L.constant(true),
        newSocket: vi.fn(),
    }
    const store = assetStore(connection, L.constant(newBoard("test")), events)
    const firstFile = new File(["first"], "first.txt")
    const secondFile = new File(["second"], "second.txt")
    const [firstId, firstUpload] = await store.uploadAsset(firstFile)
    const [secondId, secondUpload] = await store.uploadAsset(secondFile)
    await vi.waitFor(() =>
        expect(connection.send.mock.calls).toEqual([
            [{ action: "asset.put.request", assetId: firstId }],
            [{ action: "asset.put.request", assetId: secondId }],
        ]),
    )

    events.push({ action: "asset.put.response", assetId: secondId, signedUrl: "/signed/second" })
    await secondUpload
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith("/signed/second", { method: "PUT", body: secondFile })

    events.push({ action: "asset.put.response", assetId: firstId, signedUrl: "/signed/first" })
    await firstUpload
    expect(put).toHaveBeenCalledTimes(2)
    expect(put).toHaveBeenLastCalledWith("/signed/first", { method: "PUT", body: firstFile })
})
