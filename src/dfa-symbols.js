const epsilonSymbols = new Set(['ε', 'ϵ']);

export function parseAlphabet(value) {
  return parseSymbolList(value);
}

export function parseTransitionSymbols(value, alphabet) {
  const result = parseSymbolList(value);
  const alphabetSet = new Set(alphabet);
  const unknownSymbols = result.symbols.filter((symbol) => !alphabetSet.has(symbol));

  if (unknownSymbols.length > 0) {
    result.errors.push(
      `Alphabet에 없는 기호입니다: ${unknownSymbols.join(', ')}`,
    );
  }

  return result;
}

export function formatSymbols(symbols) {
  return symbols.join(', ');
}

export function findUsedSymbolsOutsideAlphabet(transitions, alphabet) {
  const alphabetSet = new Set(alphabet);
  return [
    ...new Set(
      transitions.flatMap((transition) => transition.symbols ?? [])
        .filter((symbol) => !alphabetSet.has(symbol)),
    ),
  ];
}

function parseSymbolList(value) {
  const symbols = [];
  const errors = [];

  String(value ?? '')
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean)
    .forEach((symbol) => {
      if (epsilonSymbols.has(symbol)) {
        errors.push('ε는 입력 알파벳에 추가할 수 없습니다. ENFA 전이 속성에서 선택하세요.');
        return;
      }
      if (Array.from(symbol).length !== 1) {
        errors.push(`기호는 한 문자여야 합니다: ${symbol}`);
        return;
      }
      if (!symbols.includes(symbol)) {
        symbols.push(symbol);
      }
    });

  return { symbols, errors: [...new Set(errors)] };
}
