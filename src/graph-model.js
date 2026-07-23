export function findStateById(editorState, id) {
  return editorState.states.find((automataState) => automataState.id === id);
}

export function findTransitionById(editorState, id) {
  return editorState.transitions.find((transition) => transition.id === id);
}

export function formatStateReference(editorState, stateId) {
  const automataState = findStateById(editorState, stateId);
  if (!automataState) return stateId;

  const label = automataState.label ?? automataState.id;
  return label === automataState.id
    ? automataState.id
    : `${automataState.id} (${label})`;
}

export function formatTransitionReference(editorState, transitionId) {
  const transition = findTransitionById(editorState, transitionId);
  if (!transition) return transitionId;

  const from = transition.from
    ? (findStateById(editorState, transition.from)?.label ?? transition.from)
    : '?';
  const to = transition.to
    ? (findStateById(editorState, transition.to)?.label ?? transition.to)
    : '?';

  return `${transition.id} (${from} -> ${to})`;
}

export function wouldCreateDuplicateTransition(
  editorState,
  transition,
  connectionKey,
  nodeId,
) {
  const from = connectionKey === 'from' ? nodeId : transition.from;
  const to = connectionKey === 'to' ? nodeId : transition.to;
  if (!from || !to) return false;

  // Reverse edges are distinct; only an identical directed pair is rejected.
  return editorState.transitions.some(
    (other) =>
      other.id !== transition.id && other.from === from && other.to === to,
  );
}

export function reindexGraphElements(editorState) {
  const nodeIdMap = new Map();

  editorState.states.forEach((automataState, index) => {
    const nextId = `node-${index}`;
    nodeIdMap.set(automataState.id, nextId);
    automataState.id = nextId;
    automataState.label = `q_${index}`;
  });

  // Remap references before changing edge IDs so every surviving connection
  // points at the newly compacted node IDs.
  editorState.transitions.forEach((transition) => {
    transition.from = transition.from
      ? (nodeIdMap.get(transition.from) ?? null)
      : null;
    transition.to = transition.to
      ? (nodeIdMap.get(transition.to) ?? null)
      : null;
  });

  const edgeIdMap = new Map();
  editorState.transitions.forEach((transition, index) => {
    const nextId = `edge-${index}`;
    edgeIdMap.set(transition.id, nextId);
    transition.id = nextId;
  });

  editorState.selectedTransitionId = editorState.selectedTransitionId
    ? (edgeIdMap.get(editorState.selectedTransitionId) ?? null)
    : null;
}
