function generateQueue(chunker, input) {
	if (!chunker || typeof chunker.generate !== "function") {
		throw new Error("Invalid chunker provided to generateQueue")
	}

	const queue = chunker.generate(input)
	const totalChunks = Number(chunker.totalChunks) || queue.length

	return {
		queue,
		totalChunks
	}
}

module.exports = {
	generateQueue
}
