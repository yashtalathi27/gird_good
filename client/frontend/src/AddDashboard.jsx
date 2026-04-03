import { useEffect, useState } from "react"
import { socket } from "./socket"

export default function AddDashboard({ taskName = "add" }) {
    const [nodes, setNodes] = useState(0)
    const [chunkLabel, setChunkLabel] = useState("Waiting for work to start...")
    const [partials, setPartials] = useState([])
    const [finalSum, setFinalSum] = useState(null)

    useEffect(() => {
        const handleStats = (data) => {
            setNodes(data.activeClients ?? data.activeWorkers ?? 0)
        }

        const handleChunkStatus = (data) => {
            setChunkLabel(`Chunk ${data.chunkIndex} of ${data.totalChunks} on ${data.workerCount} active node(s)`)
        }

        const handleDraw = (data) => {
            if (data?.chunk?.type !== "add") {
                return
            }

            setPartials((prev) => [...prev, Number(data.result) || 0])
        }

        const handleFinal = (value) => {
            setFinalSum(Number(value) || 0)
        }

        socket.emit("register_client", { role: "dashboard", taskName })
        socket.on("stats", handleStats)
        socket.on("chunk_status", handleChunkStatus)
        socket.on("draw", handleDraw)
        socket.on("final", handleFinal)

        return () => {
            socket.off("stats", handleStats)
            socket.off("chunk_status", handleChunkStatus)
            socket.off("draw", handleDraw)
            socket.off("final", handleFinal)
            socket.emit("register_client", { role: "idle" })
        }
    }, [taskName])

    return (
        <section>
            <h2>Distributed Sum Dashboard: {taskName}</h2>
            <p>Active nodes: {nodes}</p>
            <p>{chunkLabel}</p>
            <p>Chunk sums: {partials.length ? partials.join(" + ") : "-"}</p>
            <h3>Final sum: {finalSum ?? "Calculating..."}</h3>
        </section>
    )
}
