let totalChunks = 0

function generate(input) {
    const chunks = []
    const { width, height, size } = input

    for (let x = 0; x < width; x += size) {
        for (let y = 0; y < height; y += size) {

            let inputs = []
            let meta = []

            for (let i = x; i < x + size; i++) {
                for (let j = y; j < y + size; j++) {
                    const cx = (i - 400) / 200
                    const cy = (j - 300) / 200

                    inputs.push([cx, cy, 100])
                    meta.push({ x: i, y: j })
                }
            }

            chunks.push({
                fn: "_mandelbrot",
                inputs,
                meta,
                type: "mandelbrot"
            })
        }
    }

    totalChunks = chunks.length
    module.exports.totalChunks = totalChunks
    return chunks
}

module.exports = { generate, totalChunks }