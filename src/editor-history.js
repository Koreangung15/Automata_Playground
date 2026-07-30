export function createEditorHistory(editorState, limit = 100) {
  return {
    entries: [createEditorSnapshot(editorState)],
    index: 0,
    limit,
  };
}

export function commitEditorHistory(history, editorState) {
  const snapshot = createEditorSnapshot(editorState);
  if (JSON.stringify(snapshot) === JSON.stringify(history.entries[history.index])) {
    return false;
  }

  history.entries.splice(history.index + 1);
  history.entries.push(snapshot);
  if (history.entries.length > history.limit) history.entries.shift();
  history.index = history.entries.length - 1;
  return true;
}

export function undoEditorHistory(history) {
  if (!canUndoEditorHistory(history)) return null;
  history.index -= 1;
  return cloneSnapshot(history.entries[history.index]);
}

export function redoEditorHistory(history) {
  if (!canRedoEditorHistory(history)) return null;
  history.index += 1;
  return cloneSnapshot(history.entries[history.index]);
}

export function canUndoEditorHistory(history) {
  return history.index > 0;
}

export function canRedoEditorHistory(history) {
  return history.index < history.entries.length - 1;
}

export function createEditorSnapshot(editorState) {
  return cloneSnapshot({
    selectedType: editorState.selectedType,
    alphabet: editorState.alphabet,
    stackAlphabet: editorState.stackAlphabet,
    initialStackSymbol: editorState.initialStackSymbol,
    tapeAlphabet: editorState.tapeAlphabet,
    blankSymbol: editorState.blankSymbol,
    states: editorState.states,
    transitions: editorState.transitions,
  });
}

function cloneSnapshot(snapshot) {
  return JSON.parse(JSON.stringify(snapshot));
}
