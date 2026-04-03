let wasmCache = {}

async function loadWasm(url) {
    if (wasmCache[url]) return wasmCache[url]

    const res = await fetch(url)
    const bytes = await res.arrayBuffer()
    const wasm = await WebAssembly.instantiate(bytes)

    wasmCache[url] = wasm.instance
    return wasm.instance
}

onmessage = async function(e) {
    const { wasmUrl, chunk, chunkIndex } = e.data

    if (chunk?.type === "add") {
        const result = (chunk.values || []).reduce((sum, value) => sum + Number(value || 0), 0)

        postMessage({
            type: "result",
            payload: {
                chunk,
                result,
                chunkIndex
            }
        })

        return
    }

    const instance = await loadWasm(wasmUrl)
    const fn = instance.exports.mandelbrot || instance.exports._mandelbrot

    if (typeof fn !== "function") {
        throw new Error("WASM export mandelbrot was not found")
    }

    let result = []

    for (let index = 0; index < chunk.inputs.length; index++) {
        const input = chunk.inputs[index]
        const output = fn(...input)
        result.push(output)
    }

    postMessage({
        type: "result",
        payload: {
            chunk,
            result,
            chunkIndex
        }
    })
}