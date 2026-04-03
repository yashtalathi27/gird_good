import { useEffect, useState } from "react"
import { socket } from "./socket"
import TaskView from "./TaskView"

export default function Dashboard({ taskName = "mandelbrot" }) {
    const [nodes, setNodes] = useState(0)

    useEffect(() => {
        const handleStats = (data) => {
            setNodes(data.activeClients ?? data.activeWorkers ?? 0)
        }

        socket.emit("register_client", { role: "dashboard", taskName })
        socket.on("stats", handleStats)

        return () => {
            socket.off("stats", handleStats)
            socket.emit("register_client", { role: "idle" })
        }
    }, [taskName])

    return (
        <div>
            <TaskView title={`Distributed Dashboard: ${taskName}`} nodes={nodes} />
        </div>
    )
}