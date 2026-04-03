function combine(results) {
    return results.reduce((total, item) => total + (Number(item?.result) || 0), 0)
}

module.exports = { combine }