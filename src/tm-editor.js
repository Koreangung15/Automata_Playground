export function getTmTapeSymbolRemovalImpact(editorState, symbol) {
  const tapeOperations = [];
  editorState.transitions.forEach((transition) => {
    (transition.tapeOperations ?? []).forEach((operation, operationIndex) => {
      if (operation.read === symbol || operation.write === symbol) {
        tapeOperations.push({
          transitionId: transition.id,
          operationIndex,
          operation: { ...operation },
        });
      }
    });
  });
  return {
    removesInputSymbol: editorState.alphabet.includes(symbol),
    replacesBlankSymbol: editorState.blankSymbol === symbol,
    tapeOperations,
  };
}

export function removeTmTapeSymbol(editorState, symbol) {
  const removedInputSymbol = editorState.alphabet.includes(symbol);
  const replacedBlankSymbol = editorState.blankSymbol === symbol;
  editorState.tapeAlphabet = (editorState.tapeAlphabet ?? [])
    .filter((candidate) => candidate !== symbol);
  editorState.alphabet = editorState.alphabet
    .filter((candidate) => candidate !== symbol);

  let removedOperations = 0;
  editorState.transitions.forEach((transition) => {
    const operations = transition.tapeOperations ?? [];
    transition.tapeOperations = operations.filter(({ read, write }) => {
      const removed = read === symbol || write === symbol;
      if (removed) removedOperations += 1;
      return !removed;
    });
  });

  if (replacedBlankSymbol) {
    editorState.blankSymbol = '';
  }

  return {
    removedOperations,
    removedInputSymbol,
    replacedBlankSymbol,
    blankSymbol: editorState.blankSymbol,
  };
}
