require("dotenv").config()

const express = require("express")
const http = require("http")
const { Server } = require("socket.io")
const path = require("path")

const app = express()
const server = http.createServer(app)

// ✅ Socket.io with CORS (for React frontend)
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
})

// ✅ Serve WASM files
app.use("/wasm", express.static(path.join(__dirname, "../wasm")))

// 🔥 LOAD TASK (PLUGIN SYSTEM)
const PORT = Number(process.env.PORT) || 3000
const { generateQueue } = require("./controllers/generateQueue")

const DEFAULT_TASK_NAME = process.env.TASK_NAME || "mandelbrot"

function loadTaskBundle(taskName) {
    const resolvedTaskName = taskName === "add" ? "add" : "mandelbrot"

    return {
        taskName: resolvedTaskName,
        chunker: require(`./tasks/${resolvedTaskName}/chunker`),
        combiner: require(`./tasks/${resolvedTaskName}/combiner`),
        config: require(`./tasks/${resolvedTaskName}/config.json`)
    }
}

// 🧠 STATE
let currentTaskName = DEFAULT_TASK_NAME
let taskBundle = loadTaskBundle(currentTaskName)
let queue = []
let totalChunks = 0
let finalResults = []
let activeWorkers = 0
let activeDashboards = 0
let started = false
let startTimer = null
let runStartedAt = null
let currentAssignments = new Map()
let completedChunks = 0
const START_DELAY_MS = 5000

function resetRunState() {
    const { queue: initialQueue, totalChunks: nextTotalChunks } = generateQueue(taskBundle.chunker, taskBundle.config.input)

    queue = initialQueue.map((chunk, chunkIndex) => ({ chunk, chunkIndex }))
    totalChunks = nextTotalChunks
    finalResults = new Array(totalChunks)
    started = false
    runStartedAt = null
    currentAssignments = new Map()
    completedChunks = 0

    if (startTimer) {
        clearTimeout(startTimer)
        startTimer = null
    }
}

function switchTaskIfNeeded(taskName) {
    const resolvedTaskName = taskName === "add" ? "add" : "mandelbrot"

    if (resolvedTaskName === currentTaskName) {
        return true
    }

    if (started || currentAssignments.size > 0) {
        console.log(`⚠ Ignoring task switch to ${resolvedTaskName} because a run is already in progress`)
        return false
    }

    currentTaskName = resolvedTaskName
    taskBundle = loadTaskBundle(currentTaskName)
    resetRunState()
    console.log(`🧩 Task switched to ${currentTaskName}`)
    return true
}

resetRunState()

function startWork() {
    if (started) {
        return
    }

    started = true
    runStartedAt = Date.now()
    console.log(`▶ Starting work on ${activeWorkers} active worker(s)`)
    io.emit("start")
    dispatchAvailableChunks()
}

function emitStats() {
    io.emit("stats", {
        activeWorkers,
        activeDashboards,
        activeClients: activeWorkers
    })
}

function getActiveWorkerSockets() {
    return Array.from(io.sockets.sockets.values()).filter((socket) => socket.data.role === "worker")
}

function getTaskLabel(chunk) {
    if (chunk?.type === "add") {
        return `add:${(chunk.values || []).join(",")}`
    }

    if (chunk?.type === "mandelbrot") {
        return `mandelbrot:${(chunk.inputs || []).length} points`
    }

    return currentTaskName
}

function dispatchAvailableChunks() {
    if (!started || queue.length === 0) {
        return
    }

    const workerSockets = getActiveWorkerSockets().filter((socket) => !socket.data.busy)

    if (workerSockets.length === 0) {
        return
    }

    workerSockets.forEach((socket) => {
        if (queue.length === 0) {
            return
        }

        const assignment = queue.shift()
        const task = {
            wasmUrl: taskBundle.config.wasmUrl,
            chunk: assignment.chunk,
            chunkIndex: assignment.chunkIndex
        }

        const humanChunkIndex = assignment.chunkIndex + 1
        const taskLabel = getTaskLabel(assignment.chunk)
        currentAssignments.set(socket.id, assignment)
        socket.data.busy = true

        console.log(`[ASSIGN] worker=${socket.id} chunk=${humanChunkIndex}/${totalChunks} task=${taskLabel}`)
        socket.emit("task", task)

        io.emit("chunk_status", {
            chunkIndex: humanChunkIndex,
            totalChunks,
            workerCount: activeWorkers
        })
    })

    emitStats()
}

function finalizeRun() {
    if (completedChunks !== totalChunks) {
        return
    }

    emitStats()

    const finalResult = taskBundle.combiner.combine(finalResults)
    const totalMs = runStartedAt ? Date.now() - runStartedAt : 0

    const finalSize = Array.isArray(finalResult) ? finalResult.length : finalResult
    console.log("✅ FINAL RESULT READY:", finalSize)
    console.log(`⏱ Total time from start to final result: ${totalMs}ms`)

    io.emit("final", finalResult)
    started = false
}

// 🔌 SOCKET CONNECTION
io.on("connection", (socket) => {
    console.log("Client connected:", socket.id)

    socket.on("register_client", ({ role, taskName }) => {
        if (taskName) {
            switchTaskIfNeeded(taskName)
        }

        const previousRole = socket.data.role

        if (role === "idle") {
            if (previousRole === "worker") {
                activeWorkers = Math.max(0, activeWorkers - 1)

                const assignment = currentAssignments.get(socket.id)

                if (assignment) {
                    queue.unshift(assignment)
                    currentAssignments.delete(socket.id)
                }

                socket.data.busy = false
            } else if (previousRole === "dashboard") {
                activeDashboards = Math.max(0, activeDashboards - 1)
            }

            socket.data.role = "idle"
            emitStats()
            return
        }

        if (previousRole === role) {
            if (role === "worker") {
                socket.emit("start")
                if (started) {
                    dispatchAvailableChunks()
                }
            }

            return
        }

        if (previousRole === "worker") {
            activeWorkers = Math.max(0, activeWorkers - 1)

            const assignment = currentAssignments.get(socket.id)

            if (assignment) {
                queue.unshift(assignment)
                currentAssignments.delete(socket.id)
            }

            socket.data.busy = false
        } else if (previousRole === "dashboard") {
            activeDashboards = Math.max(0, activeDashboards - 1)
        }

        socket.data.role = role

        if (role === "worker") {
            activeWorkers++
            socket.data.busy = false
        } else if (role === "dashboard") {
            activeDashboards++
        }

        emitStats()

        if (role === "worker") {
            socket.emit("start")

            if (!started && activeWorkers > 0 && !startTimer) {
                startTimer = setTimeout(() => {
                    startTimer = null
                    startWork()
                }, START_DELAY_MS)
            }

                if (started) {
                dispatchAvailableChunks()
            }
        }
    })

    // 🔹 When client disconnects
    socket.on("disconnect", () => {
        console.log("Client disconnected:", socket.id)

        if (socket.data.role === "worker") {
            activeWorkers = Math.max(0, activeWorkers - 1)

            const assignment = currentAssignments.get(socket.id)

            if (assignment) {
                queue.unshift(assignment)
                currentAssignments.delete(socket.id)
                socket.data.busy = false
            }

            if (activeWorkers === 0 && startTimer) {
                clearTimeout(startTimer)
                startTimer = null
            }

            if (started) {
                dispatchAvailableChunks()
            }
        } else if (socket.data.role === "dashboard") {
            activeDashboards = Math.max(0, activeDashboards - 1)
        }

        emitStats()
    })

    // 🔹 Client sends result
    socket.on("result", (data) => {
        const assignment = currentAssignments.get(socket.id)

        if (!assignment) {
            return
        }

        currentAssignments.delete(socket.id)
        socket.data.busy = false

        const taskLabel = getTaskLabel(assignment.chunk)
        const humanChunkIndex = assignment.chunkIndex + 1
        console.log(`[DONE] worker=${socket.id} chunk=${humanChunkIndex}/${totalChunks} task=${taskLabel}`)

        finalResults[assignment.chunkIndex] = data
        completedChunks++
        io.emit("draw", data)

        if (completedChunks === totalChunks) {
            finalizeRun()
            return
        }

        dispatchAvailableChunks()
    })

})

// ✅ Basic route (health check)
app.get("/", (req, res) => {
    res.send("🚀 Backend running")
})

// 🚀 START SERVER
server.listen(PORT, () => {
    console.log(`🔥 Backend running on http://localhost:${PORT}`)
})