export function getAlphabetSymbolRemovalImpact(editorState, symbol) {
  if (!symbol) return { transitionSymbols: [], stackOperations: [] };

  const transitionSymbols = [];
  const stackOperations = [];

  (editorState.transitions ?? []).forEach((transition) => {
    if ((transition.symbols ?? []).includes(symbol)) {
      transitionSymbols.push({ transitionId: transition.id, symbol });
    }

    if (editorState.selectedType !== 'PDA' || !Array.isArray(transition.stackOperations)) return;

    transition.stackOperations.forEach((operation, operationIndex) => {
      if (operation.input === symbol) {
        stackOperations.push({ transitionId: transition.id, operationIndex, operation });
      }
    });
  });

  return { transitionSymbols, stackOperations };
}

export function removeAlphabetSymbolFromEditorState(editorState, symbol) {
  if (!symbol) return { transitionSymbols: [], stackOperations: [] };

  const impact = getAlphabetSymbolRemovalImpact(editorState, symbol);

  editorState.alphabet = (editorState.alphabet ?? [])
    .filter((item) => item !== symbol);

  (editorState.transitions ?? []).forEach((transition) => {
    transition.symbols = (transition.symbols ?? [])
      .filter((transitionSymbol) => transitionSymbol !== symbol);

    if (editorState.selectedType !== 'PDA' || !Array.isArray(transition.stackOperations)) return;

    transition.stackOperations = transition.stackOperations
      .filter((operation) => operation.input !== symbol);
  });

  return impact;
}
