/** "1 night", "3 nights" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
