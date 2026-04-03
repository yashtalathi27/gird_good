let totalChunks = 0

function generate(input) {
    const values = Array.isArray(input?.values) ? input.values : []
    const chunkSize = Number(input?.chunkSize) || 3
    const chunks = []

    for (let i = 0; i < values.length; i += chunkSize) {
        chunks.push({
            type: "add",
            values: values.slice(i, i + chunkSize)
        })
    }

    totalChunks = chunks.length
    module.exports.totalChunks = totalChunks
    return chunks
}

module.exports = { generate, totalChunks }