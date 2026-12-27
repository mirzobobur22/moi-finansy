const assert = require('node:assert/strict')
const {quotes, quoteForDate, nextQuoteIndex, QUOTE_INTERVAL_MS} = require('/tmp/finance-quotes-test.cjs')
assert.equal(QUOTE_INTERVAL_MS, 10000)
assert.ok(new Set(quotes.map(q => q.author)).size >= 4)
assert.ok(quotes.length >= 10)
const start = new Date(2026, 11, 27, 12)
const cycle = Array.from({length: quotes.length}, (_, i) => quoteForDate(new Date(2026, 11, 27 + i, 12)))
assert.equal(new Set(cycle).size, quotes.length)
assert.equal(quoteForDate(start), quoteForDate(new Date(2026, 11, 27, 23, 59)))
assert.equal(quoteForDate(new Date(2026, 11, 27 + quotes.length)), cycle[0])
let index = 0
const shown = []
for (let i = 0; i < quotes.length; i++) { shown.push(quotes[index]); index = nextQuoteIndex(index) }
assert.equal(new Set(shown).size, quotes.length)
assert.equal(index, 0)
console.log('Daily quote rotation: local dates and full non-repeating cycle passed')
