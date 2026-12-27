// Paraphrases, not literal quotations. Sources checked against original texts:
// Franklin, The Way to Wealth: https://www.gutenberg.org/files/43855/43855-h/43855-h.htm
// Franklin, Advice to a Young Tradesman: https://www.gutenberg.org/files/40236/40236-h/40236-h.htm
// Buffett, Berkshire letters: https://www.berkshirehathaway.com/letters/1983.html
// https://www.berkshirehathaway.com/letters/1984.html
// https://www.berkshirehathaway.com/letters/1987.html
// https://www.berkshirehathaway.com/letters/1988.html
// Additional sources: Smith, Wealth of Nations (Book II, Chapter III):
// https://www.gutenberg.org/files/38194/38194-h/38194-h.htm
// Mill, Principles of Political Economy, Book I, Chapters V and VIII:
// https://www.gutenberg.org/files/30107/30107-h/30107-h.html
// John Bogle's investing principles: https://ukd-ics.ecs.itlp.c1.vanguard.com/articles/latest-thoughts/investing-success/five-investment-lessons-from-vanguard-founder-jack-bogle
export const QUOTE_INTERVAL_MS = 10000
export const quotes = [
  { text: 'Мелкие расходы могут незаметно сложиться в большую сумму.', author: 'Бенджамин Франклин' },
  { text: 'При покупке важно сопоставлять цену и получаемую ценность.', author: 'Уоррен Баффетт' },
  { text: 'Сбережения создают капитал для будущих возможностей.', author: 'Адам Смит' },
  { text: 'Даже небольшие инвестиционные комиссии со временем влияют на результат.', author: 'Джон Богл' },
  { text: 'Записывая расходы подробно, легче увидеть, на чём можно сэкономить.', author: 'Бенджамин Франклин' },
  { text: 'Сбережение означает выбор будущего блага вместо части сегодняшнего потребления.', author: 'Джон Стюарт Милль' },
  { text: 'Хорошие намерения полезно регулярно сверять с результатами.', author: 'Уоррен Баффетт' },
  { text: 'Старайтесь тратить немного меньше, чем зарабатываете.', author: 'Бенджамин Франклин' },
  { text: 'Обдуманное сбережение увеличивает капитал, расточительство — уменьшает.', author: 'Адам Смит' },
  { text: 'Лучше сосредоточиться на том, что можно контролировать, включая расходы на инвестиции.', author: 'Джон Богл' },
  { text: 'Финансовые решения полезно оценивать с долгосрочной точки зрения.', author: 'Уоррен Баффетт' },
  { text: 'Перед покупкой стоит подумать, действительно ли она необходима.', author: 'Бенджамин Франклин' },
  { text: 'Возможность откладывать зависит от средств и готовности думать о будущем.', author: 'Джон Стюарт Милль' },
  { text: 'Понимание того, чем владеешь, помогает принимать осмысленные решения.', author: 'Уоррен Баффетт' },
  { text: 'Бережно относитесь и к времени, и к деньгам.', author: 'Бенджамин Франклин' },
] as const

/** One local-calendar day advances the cycle by exactly one, including DST. */
export function quoteForDate(date: Date) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  return quotes[((day % quotes.length) + quotes.length) % quotes.length]
}

export function nextQuoteIndex(index: number): number {
  return (index + 1) % quotes.length
}
