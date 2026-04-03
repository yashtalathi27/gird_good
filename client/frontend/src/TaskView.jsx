import { useEffect, useRef, useState } from "react"
import { socket } from "./socket"

export default function TaskView({ title, nodes = 0, status = "" }) {
    const canvasRef = useRef(null)
    const [activeNodes, setActiveNodes] = useState(nodes)
    const [chunkLabel, setChunkLabel] = useState("Waiting for work to start...")

    useEffect(() => {
        const canvas = canvasRef.current

        if (!canvas) {
            return
        }

        const ctx = canvas.getContext("2d")

        const handleDraw = (data) => {
            if (!data?.chunk?.meta || !Array.isArray(data?.result)) {
                return
            }

            data.chunk.meta.forEach((point, index) => {
                const value = data.result[index]
                const color = value === 100 ? 0 : value * 5

                ctx.fillStyle = `rgb(${color},${color},${color})`
                ctx.fillRect(point.x, point.y, 1, 1)
            })
        }

        const handleStats = (data) => {
            setActiveNodes(data.activeClients ?? data.activeWorkers ?? 0)
        }

        const handleChunkStatus = (data) => {
            setChunkLabel(`Chunk ${data.chunkIndex} of ${data.totalChunks} on ${data.workerCount} active node(s)`)
        }

        socket.on("draw", handleDraw)
        socket.on("stats", handleStats)
        socket.on("chunk_status", handleChunkStatus)

        return () => {
            socket.off("draw", handleDraw)
            socket.off("stats", handleStats)
            socket.off("chunk_status", handleChunkStatus)
        }
    }, [])

    useEffect(() => {
        setActiveNodes(nodes)
    }, [nodes])

    return (
        <section>
            <h2>⚡ {title}</h2>
            <p>Active nodes: {activeNodes}</p>
            {status ? <p>{status}</p> : null}
            <p>{chunkLabel}</p>
            <canvas ref={canvasRef} width={800} height={600} />
        </section>
    )
}