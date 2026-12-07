import * as L from "lonna"
import { AppEvent, AssetPutUrlResponse, Board } from "../../../common/src/domain"
import md5 from "md5"
import { ServerConnection } from "./server-connection"

export type AssetId = string
export type AssetURL = string

export function assetStore(
    connection: ServerConnection,
    board: L.Property<Board | undefined>,
    events: L.EventStream<AppEvent>,
) {
    let dataURLs: Record<AssetId, AssetURL> = {}

    function assetExists(assetId: string): Promise<boolean> {
        return new Promise((resolve) => {
            if (
                Object.values(board.get()?.items ?? {}).some(
                    (i) => (i.type === "image" || i.type === "video") && i.assetId === assetId && i.src,
                )
            ) {
                resolve(true)
                return
            }
            const img = new Image()
            img.onload = () => resolve(true)
            img.onerror = () => resolve(false)
            img.src = assetURL(assetId)
        })
    }

    function uploadAsset(file: Blob): Promise<[AssetId, Promise<AssetURL>]> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.readAsDataURL(file)
            reader.addEventListener("loadend", async () => {
                if (typeof reader.result !== "string") {
                    throw Error("Unexpected result type " + reader.result)
                }
                const dataURL = reader.result
                const assetId = md5(dataURL)
                dataURLs[assetId] = dataURL

                resolve([
                    assetId,
                    (async () => {
                        const exists = await assetExists(assetId)
                        const url = assetURL(assetId)
                        if (exists) {
                            return url
                        }

                        console.log("PUT REQ")

                        connection.send({ action: "asset.put.request", assetId })
                        const signedUrl = await getAssetPutResponse(assetId, events)

                        const response = await fetch(signedUrl, {
                            method: "PUT",
                            body: file,
                        })
                        if (response.ok) {
                            return url
                        } else {
                            console.error("Asset PUT failed", response)
                            throw Error("Asset PUT failed with " + response.status)
                        }
                    })(),
                ])
            })
            reader.addEventListener("error", (x) => {
                console.error("File import fail" + x)
                reject(x)
            })
        })
    }

    function getExternalAssetAsBytes(url: string) {
        return fetch(`/assets/external?src=${encodeURI(url)}`)
    }

    function getAsset(assetId: string, src?: string): AssetURL {
        if (src) return src
        const local = dataURLs[assetId]
        if (local) return local
        // When src is not set and asset not found locally, it indicates that this image was added by
        // some other user and image upload is not complete yet. (src will be set on completion)
        // Currently returned image URL if currently a 404 which results to a temporary "broken image"
        // Shown to other users while upload in progress (this is not bad, but could be better)
        // TODO: show a progress indicator instead.
        return `/not-uploaded-yet.png`
    }

    let assetStorageURL = "/assets"
    function assetURL(assetId: string) {
        return `${assetStorageURL}/${assetId}`
    }
    events.forEach((e) => {
        if (e.action === "server.config") {
            assetStorageURL = e.assetStorageURL
        }
    })

    return {
        getAsset,
        uploadAsset,
        getExternalAssetAsBytes,
    }
}

function isAssetPut(e: AppEvent): e is AssetPutUrlResponse {
    return e.action === "asset.put.response"
}

function getAssetPutResponse(assetId: string, events: L.EventStream<AppEvent>): Promise<AssetURL> {
    return new Promise((resolve) => {
        events
            .pipe(
                L.filter(isAssetPut),
                L.filter((e) => e.assetId === assetId),
                L.map((e) => e.signedUrl),
                L.take(1),
            )
            .forEach(resolve)
    })
}

export type AssetStore = ReturnType<typeof assetStore>
