export function getPdaStackAlphabetSymbolRemovalImpact(editorState, symbol) {
  if (!symbol) return [];

  return (editorState.transitions ?? []).flatMap((transition) => {
    if (!Array.isArray(transition.stackOperations)) return [];

    return transition.stackOperations
      .map((operation, operationIndex) => ({ transitionId: transition.id, operationIndex, operation }))
      .filter(({ operation }) =>
        operation.pop === symbol ||
        Array.from(operation.push ?? '').includes(symbol));
  });
}

export function removePdaStackAlphabetSymbol(editorState, symbol) {
  if (!symbol) return { removedOperations: 0 };

  const affectedOperations = getPdaStackAlphabetSymbolRemovalImpact(editorState, symbol);

  editorState.stackAlphabet = (editorState.stackAlphabet ?? [])
    .filter((item) => item !== symbol);

  if (editorState.initialStackSymbol === symbol) {
    editorState.initialStackSymbol = editorState.stackAlphabet[0] ?? '';
  }

  (editorState.transitions ?? []).forEach((transition) => {
    if (!Array.isArray(transition.stackOperations)) return;

    const remainingOperations = transition.stackOperations.filter((operation) => {
      const referencesRemovedSymbol =
        operation.pop === symbol ||
        Array.from(operation.push ?? '').includes(symbol);
      return !referencesRemovedSymbol;
    });

    transition.stackOperations = remainingOperations;
  });

  return { removedOperations: affectedOperations.length, affectedOperations };
}
