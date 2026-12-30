import dotenv from "dotenv"
import express from "express"
import expressWs from "express-ws"
import fs from "fs"
import * as Http from "http"
import * as Https from "https"
import * as path from "path"

import apiRoutes from "./api/api-routes"
import { handleBoardEvent } from "./board-event-handler"
import { BoardYJSServer } from "./board-yjs-server"
import { getConfig } from "./config"
import { connectionHandler } from "./connection-handler"
import { getEnv } from "./env"
import { authProvider, setupAuth } from "./oauth"

import { possiblyRequireAuth } from "./require-auth"
import { createGetSignedPutUrl } from "./storage"
import { WsWrapper } from "./ws-wrapper"
import Cookies from "cookies"
import { removeAuthenticatedUser, setAuthenticatedUser } from "./http-session"

dotenv.config()

export const startExpressServer = (httpPort?: number, httpsPort?: number): (() => void) => {
    const config = getConfig()

    const app = express()

    if (authProvider) {
        setupAuth(app, authProvider)
    } else {
        app.get("/logout", async (req, res) => {
            removeAuthenticatedUser(req, res)
            res.redirect("/")
        })
    }
    // Logs anyone in without a password. Only for automated tests and local development.
    if (process.env.ENABLE_TEST_LOGIN === "true") {
        app.get("/test-callback", async (req, res) => {
            const cookies = new Cookies(req, res)
            const returnTo = cookies.get("returnTo") || "/"
            setAuthenticatedUser(req, res, { domain: null, email: "ourboardtester@test.com", name: "Ourboard tester" })
            res.redirect(returnTo)
        })
    }

    possiblyRequireAuth(app)

    app.use("/", express.static("../frontend/dist"))
    app.use("/", express.static("../frontend/public"))

    if (config.storageBackend.type === "LOCAL") {
        const localDirectory = config.storageBackend.directory
        app.put("/assets/:id", (req, res) => {
            // The id is a plain name (the client uses an MD5 hash). Express decodes %2F, so never allow a path here.
            if (!/^[A-Za-z0-9_-]+$/.test(req.params.id)) {
                return res.sendStatus(400)
            }

            const w = fs.createWriteStream(path.join(localDirectory, req.params.id))

            req.pipe(w)

            req.on("end", () => {
                !res.headersSent && res.sendStatus(200)
            })

            w.on("error", () => {
                res.sendStatus(500)
            })
        })
        app.use("/assets", express.static(localDirectory))
    }

    app.get("/assets/external", (req, res) => {
        const src = req.query.src
        if (typeof src !== "string" || ["http://", "https://"].every((prefix) => !src.startsWith(prefix)))
            return res.send(400)
        const protocol = src.startsWith("https://") ? Https : Http

        protocol
            .request(src, (upstreamResponse) => {
                const status = upstreamResponse.statusCode ?? 0
                const contentType = (upstreamResponse.headers["content-type"] ?? "").toLowerCase()
                if (status !== 200 || !contentType.startsWith("image/") || contentType.startsWith("image/svg")) {
                    upstreamResponse.resume()
                    return res.sendStatus(502)
                }
                res.writeHead(status, { "content-type": contentType, "x-content-type-options": "nosniff" })
                upstreamResponse
                    .pipe(res, {
                        end: true,
                    })
                    .on("error", (err) => res.status(500).send(err.message))
            })
            // Without this handler, an address that can't be reached stops the whole server.
            .on("error", () => {
                if (!res.headersSent) res.sendStatus(502)
            })
            .end()
    })

    app.get("/b/:boardId", async (req, res) => {
        res.sendFile(path.resolve("../frontend/dist/index.html"))
    })

    app.use(apiRoutes.handler())

    let stop = () => {}

    if (httpPort) {
        const http = new Http.Server(app)
        startWs(http, app)
        http.listen(httpPort, () => {
            console.log("Listening HTTP on port " + httpPort)
        })
        const prevStop = stop
        stop = () => {
            prevStop()
            http.close()
        }
    }

    if (httpsPort) {
        let https = new Https.Server(
            {
                cert: fs.readFileSync(getEnv("HTTPS_CERT_FILE")),
                key: fs.readFileSync(getEnv("HTTPS_KEY_FILE")),
            },
            app,
        )
        startWs(https, app)
        https.listen(httpsPort, () => {
            console.log("Listening HTTPS on port " + httpsPort)
        })
        const prevStop = stop
        stop = () => {
            prevStop()
            https.close()
        }
    }

    const redirectURL = process.env.REDIRECT_URL
    if (redirectURL) {
        app.get("*", function (req, res, next) {
            if (req.headers["x-forwarded-proto"] !== "https") {
                res.redirect(redirectURL)
            } else {
                next()
            }
        })
    }
    return stop
}

function startWs(http: any, app: express.Express) {
    const ws: expressWs.Instance = expressWs(app, http)

    const signedPutUrl = createGetSignedPutUrl(getConfig().storageBackend)

    ws.app.ws("/socket/lobby", (socket, req) => {
        connectionHandler(WsWrapper(socket), handleBoardEvent(null, signedPutUrl))
    })
    ws.app.ws("/socket/board/:boardId", (socket, req) => {
        const boardId = req.params.boardId
        connectionHandler(WsWrapper(socket), handleBoardEvent(boardId, signedPutUrl))
    })

    BoardYJSServer(ws, "/socket/yjs/board/:boardId/")

    ws.app.ws("*", (socket, req) => {
        console.warn(`Unexpected WS connection: ${req.url} `)
        socket.close()
    })
}
