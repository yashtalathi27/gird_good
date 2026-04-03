import { useState } from "react"
import WorkerClient from "./WorkerClient"
import Dashboard from "./Dashboard"
import AddDashboard from "./AddDashboard"

export default function App() {
    const [mode, setMode] = useState("home")
    const [selectedTask, setSelectedTask] = useState("mandelbrot")

    const tasks = [
        {
            id: "mandelbrot",
            title: "Mandelbrot",
            description: "Render the fractal in distributed chunks."
        },
        {
            id: "add",
            title: "Add",
            description: "Split 15 numbers into chunks of 3 and sum them."
        }
    ]

    const openDashboard = (taskName) => {
        setSelectedTask(taskName)
        setMode("dashboard")
    }

    const donateCompute = (taskName) => {
        setSelectedTask(taskName)
        setMode("worker")
    }

    if (mode === "home") {
        return (
            <main>
                <h1>Choose a task</h1>
                <p>Pick one task, then donate compute for that task.</p>
                <div>
                    {tasks.map((task) => (
                        <article key={task.id}>
                            <h2>{task.title}</h2>
                            <p>{task.description}</p>
                            <button onClick={() => openDashboard(task.id)}>Open Dashboard</button>
                            <button onClick={() => donateCompute(task.id)}>Donate PC</button>
                        </article>
                    ))}
                </div>
            </main>
        )
    }

    return (
        <div>
            <button onClick={() => setMode("home")}>Back</button>
            <button onClick={() => openDashboard(selectedTask)}>Dashboard</button>
            <button onClick={() => setMode("worker")}>Donate Compute</button>

            <p>Selected task: {selectedTask}</p>

            {mode === "dashboard" && selectedTask === "mandelbrot" && <Dashboard taskName={selectedTask} />}
            {mode === "dashboard" && selectedTask === "add" && <AddDashboard taskName={selectedTask} />}
            {mode === "worker" && <WorkerClient taskName={selectedTask} />}
        </div>
    )
}