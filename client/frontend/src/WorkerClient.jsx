import { useEffect, useState } from "react"
import { socket } from "./socket"
import TaskView from "./TaskView"

export default function WorkerClient({ taskName = "mandelbrot" }) {
    const [status, setStatus] = useState("Waiting to join the worker pool...")

    useEffect(() => {
        const worker = new Worker(new URL("./worker.js", import.meta.url))

        socket.emit("register_client", { role: "worker", taskName })

        const handleStart = () => {
            setStatus(`Ready to process ${taskName} chunks...`)
        }

        const handleTask = (task) => {
            setStatus(`Processing ${taskName} chunk ${task.chunkIndex + 1}...`)
            worker.postMessage(task)
        }

        worker.onmessage = (e) => {
            const message = e.data

            if (message.type === "result") {
                socket.emit("result", message.payload)
                setStatus("Chunk complete, waiting for the next one...")
            }
        }

        socket.on("start", handleStart)
        socket.on("task", handleTask)

        return () => {
            socket.off("start", handleStart)
            socket.off("task", handleTask)
            socket.emit("register_client", { role: "idle" })
            worker.terminate()
        }
    }, [taskName])

    return <TaskView title={`Donating Compute: ${taskName}`} status={status} />
}