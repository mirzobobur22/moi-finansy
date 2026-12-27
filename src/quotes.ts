// Paraphrases, not literal quotations. Sources checked against original texts:
// Franklin, The Way to Wealth: https://www.gutenberg.org/files/43855/43855-h/43855-h.htm
// Franklin, Advice to a Young Tradesman: https://www.gutenberg.org/files/40236/40236-h/40236-h.htm
// Buffett, Berkshire letters: https://www.berkshirehathaway.com/letters/1983.html
// https://www.berkshirehathaway.com/letters/1984.html
// https://www.berkshirehathaway.com/letters/1987.html
// https://www.berkshirehathaway.com/letters/1988.html
export const quotes = [
  { text: 'Мелкие расходы могут незаметно сложиться в большую сумму.', author: 'Бенджамин Франклин' },
  { text: 'Записывая расходы подробно, легче увидеть, на чём можно сэкономить.', author: 'Бенджамин Франклин' },
  { text: 'Старайтесь тратить немного меньше, чем зарабатываете.', author: 'Бенджамин Франклин' },
  { text: 'Бережно относитесь и к времени, и к деньгам.', author: 'Бенджамин Франклин' },
  { text: 'Постоянные расходы стоит учитывать даже тогда, когда доход непостоянен.', author: 'Бенджамин Франклин' },
  { text: 'Перед покупкой стоит подумать, действительно ли она необходима.', author: 'Бенджамин Франклин' },
  { text: 'Хорошие намерения полезно регулярно сверять с результатами.', author: 'Уоррен Баффетт' },
  { text: 'При покупке важно сопоставлять цену и получаемую ценность.', author: 'Уоррен Баффетт' },
  { text: 'Финансовые решения полезно оценивать с долгосрочной точки зрения.', author: 'Уоррен Баффетт' },
  { text: 'Понимание того, чем владеешь, помогает принимать осмысленные решения.', author: 'Уоррен Баффетт' },
] as const

/** One local-calendar day advances the cycle by exactly one, including DST. */
export function quoteForDate(date: Date) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  return quotes[((day % quotes.length) + quotes.length) % quotes.length]
}

export function nextQuoteIndex(index: number): number {
  return (index + 1) % quotes.length
}
