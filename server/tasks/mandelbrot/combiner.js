function combine(results) {
    return results.flatMap(r => r.result)
}

module.exports = { combine }