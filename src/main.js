import './styles.css';
import {
  automataTypes,
  edgeNodeGap,
  endpointSnapDistancePx,
  nodeRadius,
  reciprocalTransitionMinSeparation,
} from './config.js';
import { createExampleEditorState, createInitialEditorState } from './editor-state.js';
import { parseAutomatonJson, serializeAutomaton } from './automaton-io.js';
import {
  canRedoEditorHistory,
  canUndoEditorHistory,
  commitEditorHistory,
  createEditorHistory,
  redoEditorHistory,
  undoEditorHistory,
} from './editor-history.js';
import {
  formatSymbols,
  parseAlphabet,
} from './dfa-symbols.js';
import { validateDfaInput } from './dfa-validation.js';
import { epsilonSymbol } from './enfa-validation.js';
import { pdaEpsilon } from './pda-validation.js';
import { getAlphabetSymbolRemovalImpact, removeAlphabetSymbolFromEditorState } from './alphabet-editor.js';
import { getPdaStackAlphabetSymbolRemovalImpact, removePdaStackAlphabetSymbol } from './pda-editor.js';
import {
  getTmTapeSymbolRemovalImpact,
  removeTmTapeSymbol,
} from './tm-editor.js';
import {
  createAutomatonExecution,
  stepAutomatonExecution,
  supportsAutomatonRuntime,
  validateAutomaton,
} from './automaton-runtime.js';
import {
  captureExecutionSession,
  restoreExecutionSession,
} from './execution-session.js';
import {
  copyPresentationFrame,
  copyTransitionFrame,
  createInitialPresentation,
  createStepPresentationFrames,
  formatExecutionStartLog,
  formatPdaLimitReasons,
  formatTmConfigurationTex,
  getTmComputationPresentation,
  getActiveStateIds,
  toStackViewerConfigurations,
} from './execution-presentation.js';
import {
  collectValidationHighlights,
  createValidationHighlights,
  getOperationKey,
  hasOperationError,
  hasOperationFieldError,
  hasOperationWarning,
  hasMissingTransitionError,
  hasTransitionEndpointError,
  hasTransitionFieldError,
  hasTransitionSymbolHighlight,
  isValidationHighlightVisible,
  resetValidationHighlights,
} from './validation-highlights.js';
import {
  clamp,
  getCubicPoint,
  getNodeAnchorPoint,
  getQuadraticPoint,
  getStartArrowGeometry,
  rotateVector,
} from './graph-geometry.js';
import {
  findStateById,
  findTransitionById,
  formatStateReference,
  formatTransitionReference,
  reindexGraphElements,
  wouldCreateDuplicateTransition,
} from './graph-model.js';
import { createSvgElement, renderMathLabel } from './svg-utils.js';
import { createAppMarkup } from './app-template.js';
import { renderFormalDefinition } from './formal-definition.js';
import { createActivityPanel } from './activity-panel.js';
import { setupColumnLayout } from './column-layout.js';
import { setupResponsiveLayout } from './responsive-layout.js';
import {
  createPdaOperationPanel,
  formatPdaOperation,
  formatPdaOperations,
} from './pda-operation-panel.js';
import {
  createTmOperationPanel,
  formatTmOperation,
  formatTmOperations,
} from './tm-operation-panel.js';

const state = createInitialEditorState();
const editorHistory = createEditorHistory(state);

document.querySelector('#app').innerHTML = createAppMarkup(automataTypes);

const graphCanvas = document.querySelector('#graph-canvas');
const boardLayer = document.querySelector('#board-layer');
const edgeLayer = document.querySelector('#edge-layer');
const nodeLayer = document.querySelector('#node-layer');
const contextMenu = document.querySelector('#context-menu');
const activityPanel = document.querySelector('#activity-panel');
const activityTitle = document.querySelector('#activity-title');
const activityMessage = document.querySelector('#activity-message');
const activityDetails = document.querySelector('#activity-details');
const activityImpactList = document.querySelector('#activity-impact-list');
const activityActions = document.querySelector('#activity-actions');
const activityCancelButton = document.querySelector('#activity-cancel');
const activityAcceptButton = document.querySelector('#activity-accept');
const runnerInput = document.querySelector('#runner-input');
const runLogText = document.querySelector('#run-log-text');
const inputProgress = document.querySelector('#input-progress');
const tmConfiguration = document.querySelector('#tm-configuration');
const dfaDefinition = document.querySelector('#dfa-definition');
const mathJaxStatus = document.querySelector('#mathjax-status');
const definitionType = document.querySelector('#definition-type');
const loadJsonInput = document.querySelector('#load-json-input');
const undoButton = document.querySelector('#undo-edit');
const redoButton = document.querySelector('#redo-edit');
const executionSpeed = document.querySelector('#execution-speed');
const executionSpeedValue = document.querySelector('#execution-speed-value');
const previousStepButton = document.querySelector('#previous-step');
const stackEditorSection = document.querySelector('#stack-editor-section');
const stackAlphabetInput = document.querySelector('#stack-alphabet-input');
const initialStackSymbolInput = document.querySelector('#initial-stack-symbol-input');
const tapeEditorSection = document.querySelector('#tape-editor-section');
const tapeAlphabetInput = document.querySelector('#tape-alphabet-input');
const blankSymbolInput = document.querySelector('#blank-symbol-input');
const pdaStackViewer = document.querySelector('#pda-stack-viewer');
const pdaStackConfigurations = document.querySelector('#pda-stack-configurations');
const pdaStackViewerStatus = document.querySelector('#pda-stack-viewer-status');
const tmTapeViewer = document.querySelector('#tm-tape-viewer');
const tmTapeCells = document.querySelector('#tm-tape-cells');
const tmTapeViewerStatus = document.querySelector('#tm-tape-viewer-status');
const tmComputedOutput = document.querySelector('#tm-computed-output');
const executionResult = document.querySelector('#execution-result');
const workspace = document.querySelector('.workspace');
const mobilePanelNavigation = document.querySelector('.mobile-panel-nav');
const activity = createActivityPanel({
  panel: activityPanel,
  titleElement: activityTitle,
  messageElement: activityMessage,
  detailsElement: activityDetails,
  impactList: activityImpactList,
  actionsElement: activityActions,
  cancelButton: activityCancelButton,
  acceptButton: activityAcceptButton,
});
setupResponsiveLayout({
  workspace,
  navigation: mobilePanelNavigation,
  activityActions,
});
setupColumnLayout(workspace);

function setExecutionResult(status, text) {
  executionResult.className = `execution-result is-${status}`;
  executionResult.querySelector('strong').textContent = text;
}

const execution = {
  session: null,
  timerId: null,
  log: [],
  steps: [],
  phase: 'state',
  transitionFrame: null,
  stateFrameIds: null,
  pendingFrames: [],
};
const validationHighlights = createValidationHighlights();
const deleteImpactHighlights = {
  stateIds: new Set(),
  transitionIds: new Set(),
  operationKeys: new Set(),
  inputSymbols: new Set(),
  tapeSymbols: new Set(),
  fieldNames: new Set(),
};
const pdaOperationPanel = createPdaOperationPanel({
  root: contextMenu,
  getEditorState: () => state,
  getTransitionId: () =>
    state.contextTarget?.type === 'transition'
      ? state.contextTarget.id
      : null,
  onChange: () => applyContextMenu(),
  highlights: {
    isVisible: isValidationHighlightsVisible,
    isDeleteImpact: isOperationDeleteImpact,
    isOperationError: isOperationValidationError,
    isOperationWarning: isOperationValidationWarning,
    isFieldError: isOperationFieldValidationError,
  },
});
const tmOperationPanel = createTmOperationPanel({
  root: contextMenu,
  getEditorState: () => state,
  getTransitionId: () =>
    state.contextTarget?.type === 'transition'
      ? state.contextTarget.id
      : null,
  onChange: () => applyContextMenu(),
  highlights: {
    isVisible: isValidationHighlightsVisible,
    isDeleteImpact: isOperationDeleteImpact,
    isOperationError: isOperationValidationError,
    isFieldError: isOperationFieldValidationError,
    isTransitionFieldError: isTransitionFieldValidationError,
  },
});

function renderStackEditor() {
  const isPda = state.selectedType === 'PDA';
  stackEditorSection.hidden = !isPda;
  if (!isPda) return;
  const chips = document.querySelector('#stack-alphabet-chips');
  chips.innerHTML = '';
  (state.stackAlphabet ?? []).forEach((symbol) => {
    const chip = document.createElement('span');
    chip.className = 'alphabet-chip';
    const text = document.createElement('span');
    text.textContent = symbol;
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'alphabet-chip-remove stack-alphabet-chip-remove';
    removeButton.setAttribute('aria-label', `Remove stack symbol ${symbol}`);
    removeButton.textContent = '×';
    removeButton.addEventListener('click', () => removeStackAlphabetSymbol(symbol));
    chip.append(text, removeButton);
    chips.appendChild(chip);
  });
  initialStackSymbolInput.innerHTML = '';
  (state.stackAlphabet ?? []).forEach((symbol) => {
    const option = document.createElement('option');
    option.value = symbol;
    option.textContent = symbol;
    option.selected = symbol === state.initialStackSymbol;
    initialStackSymbolInput.appendChild(option);
  });
}

function renderTapeEditor() {
  const isTm = state.selectedType === 'TM';
  tapeEditorSection.hidden = !isTm;
  if (!isTm) return;

  const chips = document.querySelector('#tape-alphabet-chips');
  chips.innerHTML = '';
  (state.tapeAlphabet ?? []).forEach((symbol) => {
    const chip = document.createElement('span');
    chip.className = 'alphabet-chip';
    chip.dataset.tapeSymbol = symbol;
    const text = document.createElement('span');
    text.textContent = symbol;
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'alphabet-chip-remove tape-alphabet-chip-remove';
    removeButton.setAttribute('aria-label', `Remove tape symbol ${symbol}`);
    removeButton.textContent = '×';
    removeButton.addEventListener('click', () => removeTapeAlphabetSymbol(symbol));
    chip.append(text, removeButton);
    chips.appendChild(chip);
  });

  blankSymbolInput.innerHTML = '';
  const availableBlankSymbols = (state.tapeAlphabet ?? [])
    .filter((symbol) => !state.alphabet.includes(symbol));
  if (!state.blankSymbol ||
      !availableBlankSymbols.includes(state.blankSymbol)) {
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select blank symbol';
    placeholder.selected = true;
    placeholder.disabled = true;
    blankSymbolInput.appendChild(placeholder);
  }
  availableBlankSymbols
    .forEach((symbol) => {
      const option = document.createElement('option');
      option.value = symbol;
      option.textContent = symbol;
      option.selected = symbol === state.blankSymbol;
      blankSymbolInput.appendChild(option);
    });
}

function showTapeAlphabetError(message) {
  const error = document.querySelector('#tape-alphabet-error');
  error.textContent = message;
  error.hidden = !message;
  document.querySelector('#tape-alphabet-editor')
    .classList.toggle('has-error', Boolean(message));
}

function addTapeAlphabetSymbol(value) {
  if (isEditorLocked()) return;
  const result = parseAlphabet(value);
  if (result.errors.length > 0) {
    showTapeAlphabetError(result.errors[0]);
    return;
  }
  const symbols = result.symbols.filter(
    (symbol) => !state.tapeAlphabet.includes(symbol),
  );
  if (symbols.length === 0) {
    showTapeAlphabetError('이미 등록된 테이프 기호입니다.');
    return;
  }
  state.tapeAlphabet.push(...symbols);
  if (!state.blankSymbol) {
    state.blankSymbol = symbols.find(
      (symbol) => !state.alphabet.includes(symbol),
    ) ?? '';
  }
  tapeAlphabetInput.value = '';
  showTapeAlphabetError('');
  recordEditorHistory();
  render();
}

async function removeTapeAlphabetSymbol(symbol) {
  if (isEditorLocked() || !symbol) return;
  const impact = getTmTapeSymbolRemovalImpact(state, symbol);
  const hasImpact = impact.removesInputSymbol ||
    impact.replacesBlankSymbol ||
    impact.tapeOperations.length > 0;
  if (hasImpact && !await confirmTapeAlphabetRemoval(symbol, impact)) {
    return;
  }

  clearValidationHighlights();
  const { removedOperations } = removeTmTapeSymbol(state, symbol);
  showTapeAlphabetError('');
  recordEditorHistory();
  renderAlphabetEditor();
  render();
  syncAlphabetDependentUi();
  setHelp(
    removedOperations > 0
      ? `Removed tape symbol ${symbol} and ${removedOperations} affected tape operation${removedOperations === 1 ? '' : 's'}.`
      : `Removed tape symbol ${symbol}.`,
    'warning',
  );
}

document.querySelector('#tape-alphabet-editor').addEventListener('click', (event) => {
  if (!event.target.closest('.tape-alphabet-chip-remove')) {
    tapeAlphabetInput.focus();
  }
});
tapeAlphabetInput.addEventListener('input', () => showTapeAlphabetError(''));
tapeAlphabetInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addTapeAlphabetSymbol(tapeAlphabetInput.value);
  } else if (event.key === 'Backspace' && tapeAlphabetInput.value === '') {
    event.preventDefault();
    removeTapeAlphabetSymbol(state.tapeAlphabet.at(-1));
  }
});
tapeAlphabetInput.addEventListener('blur', () => {
  if (tapeAlphabetInput.value.trim()) {
    addTapeAlphabetSymbol(tapeAlphabetInput.value);
  }
});
blankSymbolInput.addEventListener('change', () => {
  state.blankSymbol = blankSymbolInput.value;
  showTapeAlphabetError('');
  recordEditorHistory();
  render();
});

function renderPdaStackViewer(configurations = null, status = 'Initial configuration') {
  const isPda = state.selectedType === 'PDA';
  pdaStackViewer.hidden = !isPda;
  if (!isPda) return;
  pdaStackViewerStatus.textContent = status;
  pdaStackConfigurations.innerHTML = '';
  const visibleConfigurations = configurations ?? [{
    stateLabel: state.states.find(({ isStart }) => isStart)?.label ?? 'q_0',
    stack: state.initialStackSymbol ? [state.initialStackSymbol] : [],
  }];
  visibleConfigurations.forEach(({ stateLabel, stack }, index) => {
    const card = document.createElement('div');
    card.className = 'pda-stack-configuration';
    const label = document.createElement('span');
    label.className = 'pda-stack-configuration-label';
    label.textContent = `${stateLabel} · branch ${index + 1}`;
    const stackBody = document.createElement('div');
    stackBody.className = 'pda-stack-body';
    [...stack].reverse().forEach((symbol) => {
      const cell = document.createElement('span');
      cell.className = 'pda-stack-cell';
      cell.textContent = symbol;
      stackBody.appendChild(cell);
    });
    if (stack.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'pda-stack-empty';
      empty.textContent = 'ε';
      stackBody.appendChild(empty);
    }
    const bottom = document.createElement('span');
    bottom.className = 'pda-stack-bottom';
    bottom.setAttribute('aria-label', 'Bottom of stack');
    stackBody.appendChild(bottom);
    card.append(label, stackBody);
    pdaStackConfigurations.appendChild(card);
  });
}

function renderTmTapeViewer(session = null) {
  const isTm = state.selectedType === 'TM';
  tmTapeViewer.hidden = !isTm;
  if (!isTm) return;

  const headPosition = session?.headPosition ?? 0;
  const tape = session?.tape ?? new Map(
    Array.from(runnerInput.value)
      .map((symbol, position) => [position, symbol])
      .filter(([, symbol]) => symbol !== state.blankSymbol),
  );
  const blank = state.blankSymbol || '□';
  tmTapeViewerStatus.textContent = `Head at ${headPosition}`;
  const hasComputationResult = Boolean(
    session?.status === 'completed' && session.accepted,
  );
  tmComputedOutput.hidden = !hasComputationResult;
  tmComputedOutput.classList.toggle(
    'is-invalid',
    session?.computationStatus === 'invalid-output',
  );
  tmComputedOutput.querySelector('span').textContent =
    session?.computationStatus === 'invalid-output'
      ? 'Computation'
      : 'Computed output';
  tmComputedOutput.querySelector('strong').textContent =
    session?.computationStatus === 'computed'
      ? session.computedOutput || 'ε'
      : session?.computationStatus === 'invalid-output'
        ? 'Non-computable'
        : '';
  tmTapeCells.innerHTML = '';

  const occupiedPositions = [...tape.keys()];
  const contentStart = occupiedPositions.length > 0
    ? Math.min(headPosition, ...occupiedPositions)
    : headPosition;
  const contentEnd = occupiedPositions.length > 0
    ? Math.max(headPosition, ...occupiedPositions)
    : headPosition;
  const minimumCellCount = 11;
  const contentCellCount = contentEnd - contentStart + 1;
  const paddingCellCount = Math.max(10, minimumCellCount - contentCellCount);
  const leftPadding = Math.floor(paddingCellCount / 2);
  const rightPadding = paddingCellCount - leftPadding;
  const firstVisiblePosition = contentStart - leftPadding;
  const lastVisiblePosition = contentEnd + rightPadding;

  tmTapeCells.style.setProperty(
    '--tm-tape-cell-count',
    String(lastVisiblePosition - firstVisiblePosition + 1),
  );

  for (
    let position = firstVisiblePosition;
    position <= lastVisiblePosition;
    position += 1
  ) {
    const cell = document.createElement('div');
    cell.className = [
      'tm-tape-cell',
      position === headPosition ? 'is-head' : '',
      isValidationHighlightsVisible() &&
      validationHighlights.inputIndices.has(position)
        ? 'is-validation-error'
        : '',
    ].filter(Boolean).join(' ');
    const index = document.createElement('span');
    index.className = 'tm-tape-index';
    index.textContent = String(position);
    const symbol = document.createElement('strong');
    symbol.className = 'tm-tape-symbol';
    symbol.textContent = tape.get(position) ?? blank;
    const head = document.createElement('span');
    head.className = 'tm-tape-head';
    head.textContent = position === headPosition ? '▲' : '';
    cell.append(index, symbol, head);
    tmTapeCells.appendChild(cell);
  }

  const focusCell =
    tmTapeCells.querySelector('.tm-tape-cell.is-validation-error') ??
    tmTapeCells.querySelector('.tm-tape-cell.is-head');
  if (focusCell) {
    const tapeBounds = tmTapeCells.getBoundingClientRect();
    const focusBounds = focusCell.getBoundingClientRect();
    const focusCenterWithinTape =
      tmTapeCells.scrollLeft +
      focusBounds.left -
      tapeBounds.left +
      focusBounds.width / 2;
    const centeredScrollPosition =
      focusCenterWithinTape - tmTapeCells.clientWidth / 2;
    tmTapeCells.scrollLeft = Math.max(0, centeredScrollPosition);
  }
}

function renderTmExecutionConfiguration(session = null) {
  const isTm = state.selectedType === 'TM';
  inputProgress.hidden = isTm;
  tmConfiguration.hidden = !isTm;
  if (!isTm) return;

  const visibleSession = session ?? {
    tm: state,
    currentStateId: state.states.find(({ isStart }) => isStart)?.id ?? '',
    headPosition: 0,
    tape: new Map(
      Array.from(runnerInput.value)
        .map((symbol, position) => [position, symbol])
        .filter(([, symbol]) => symbol !== state.blankSymbol),
    ),
  };
  window.MathJax?.typesetClear?.([tmConfiguration]);
  tmConfiguration.textContent = formatTmConfigurationTex(
    visibleSession,
    getStateLabel,
  );
  const typesetting = window.MathJax?.typesetPromise?.([tmConfiguration]);
  typesetting?.then(() => {
    tmConfiguration
      .querySelectorAll('mjx-container[tabindex], mjx-container [tabindex]')
      .forEach((element) => element.removeAttribute('tabindex'));
  }).catch(() => {});
}

function showStackAlphabetError(message) {
  const error = document.querySelector('#stack-alphabet-error');
  error.textContent = message;
  error.hidden = !message;
  document.querySelector('#stack-alphabet-editor').classList.toggle('has-error', Boolean(message));
}

function addStackAlphabetSymbol(value) {
  if (isEditorLocked()) return;
  const result = parseAlphabet(value);
  if (result.errors.length > 0) return showStackAlphabetError(result.errors[0]);
  const symbols = result.symbols.filter((symbol) => !state.stackAlphabet.includes(symbol));
  if (symbols.length === 0) return showStackAlphabetError('이미 등록된 스택 기호입니다.');
  state.stackAlphabet.push(...symbols);
  if (!state.initialStackSymbol) state.initialStackSymbol = state.stackAlphabet[0];
  stackAlphabetInput.value = '';
  showStackAlphabetError('');
  renderStackEditor();
  recordEditorHistory();
  render();
}

async function removeStackAlphabetSymbol(symbol) {
  if (isEditorLocked()) return;
  const affectedOperations = getPdaStackAlphabetSymbolRemovalImpact(state, symbol);
  if (affectedOperations.length > 0 &&
      !await confirmStackAlphabetRemoval(symbol, affectedOperations)) return;

  clearValidationHighlights();
  const { removedOperations } = removePdaStackAlphabetSymbol(state, symbol);
  showStackAlphabetError('');
  recordEditorHistory();
  render();
  setHelp(
    removedOperations > 0
      ? `Removed stack symbol ${symbol} and ${removedOperations} affected stack operation${removedOperations === 1 ? '' : 's'}.`
      : `Removed stack symbol ${symbol}.`,
    'warning',
  );
}

document.querySelector('#stack-alphabet-editor').addEventListener('click', (event) => {
  if (!event.target.closest('.stack-alphabet-chip-remove')) stackAlphabetInput.focus();
});
stackAlphabetInput.addEventListener('input', () => showStackAlphabetError(''));
stackAlphabetInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addStackAlphabetSymbol(stackAlphabetInput.value);
  } else if (event.key === 'Backspace' && stackAlphabetInput.value === '') {
    event.preventDefault();
    removeStackAlphabetSymbol(state.stackAlphabet.at(-1));
  }
});
stackAlphabetInput.addEventListener('blur', () => {
  if (stackAlphabetInput.value.trim()) addStackAlphabetSymbol(stackAlphabetInput.value);
});
initialStackSymbolInput.addEventListener('change', () => {
  state.initialStackSymbol = initialStackSymbolInput.value;
  recordEditorHistory();
  render();
});

document.addEventListener('pointerdown', dismissTransitionHandlesOnOtherEvent, true);
document.addEventListener('click', dismissTransitionHandlesOnOtherEvent, true);
document.addEventListener('keydown', handleHistoryShortcut);
window.addEventListener('mathjax-ready', renderDfaDefinition);
window.addEventListener('mathjax-ready', () => {
  renderTmExecutionConfiguration(execution.session);
});

// Global listeners only coordinate gestures. Each gesture keeps its own
// transient snapshot in editor state and updates the smallest possible layer.
document.querySelector('#automata-type').addEventListener('change', (event) => {
  stopExecution();
  execution.session = null;
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  clearValidationHighlights();
  clearExecutionVisuals();
  const example = createExampleEditorState(event.target.value);
  state.selectedType = example.selectedType;
  state.alphabet = example.alphabet;
  state.stackAlphabet = example.stackAlphabet;
  state.initialStackSymbol = example.initialStackSymbol;
  state.tapeAlphabet = example.tapeAlphabet;
  state.blankSymbol = example.blankSymbol;
  state.states = example.states;
  state.transitions = example.transitions;
  state.viewport = example.viewport;
  state.selectedTransitionId = null;
  runnerInput.value = example.sampleInput;
  closeContextMenu();
  document.querySelector('#canvas-type').textContent = state.selectedType;
  renderAlphabetEditor();
  renderStackEditor();
  renderTapeEditor();
  render();
  requestAnimationFrame(() => fitViewportToBoard(false));
  renderInputProgress(Array.from(runnerInput.value), 0);
  runLogText.textContent = `${state.selectedType} example loaded. Ready to validate.`;
  setExecutionResult('ready', 'Ready');
  setHelp(`${state.selectedType} example loaded.`, 'success');
  recordEditorHistory();
});

const alphabetSymbolInput = document.querySelector('#alphabet-symbol-input');
document.querySelector('#alphabet-editor').addEventListener('click', (event) => {
  if (!event.target.closest('.alphabet-chip-remove')) {
    alphabetSymbolInput.focus();
  }
});
alphabetSymbolInput.addEventListener('input', () => {
  showAlphabetError('');
});
alphabetSymbolInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addAlphabetSymbol(alphabetSymbolInput.value);
    return;
  }

  if (event.key === 'Backspace' && alphabetSymbolInput.value === '') {
    event.preventDefault();
    removeAlphabetSymbol(state.alphabet.at(-1));
  }
});
alphabetSymbolInput.addEventListener('blur', () => {
  if (alphabetSymbolInput.value.trim()) {
    addAlphabetSymbol(alphabetSymbolInput.value);
  }
});
renderAlphabetEditor();

function addAlphabetSymbol(value) {
  if (isEditorLocked()) return;
  clearValidationHighlights();
  if (!String(value ?? '').trim()) {
    showAlphabetError('');
    return;
  }

  const result = parseAlphabet(value);
  if (result.errors.length > 0) {
    showAlphabetError(result.errors[0]);
    return;
  }

  const newSymbols = result.symbols.filter(
    (symbol) => !state.alphabet.includes(symbol),
  );
  if (newSymbols.length === 0) {
    showAlphabetError('이미 등록된 기호입니다.');
    return;
  }
  if (state.selectedType === 'TM' && newSymbols.includes(state.blankSymbol)) {
    showAlphabetError('Blank symbol은 input alphabet에 추가할 수 없습니다.');
    return;
  }

  state.alphabet.push(...newSymbols);
  if (state.selectedType === 'TM') {
    newSymbols.forEach((symbol) => {
      if (!state.tapeAlphabet.includes(symbol)) state.tapeAlphabet.push(symbol);
    });
  }
  recordEditorHistory();
  alphabetSymbolInput.value = '';
  showAlphabetError('');
  renderAlphabetEditor();
  renderTapeEditor();
  renderEdges();
  syncAlphabetDependentUi();
  setHelp(`Alphabet updated: ${formatSymbols(state.alphabet)}.`, 'success');
}

async function removeAlphabetSymbol(symbol) {
  if (isEditorLocked()) return;
  if (!symbol) return;

  const impact = getAlphabetSymbolRemovalImpact(state, symbol);
  if (hasAlphabetRemovalImpact(impact) && !await confirmAlphabetRemoval(symbol, impact)) return;

  clearValidationHighlights();
  removeAlphabetSymbolFromEditorState(state, symbol);
  recordEditorHistory();
  showAlphabetError('');
  renderAlphabetEditor();
  render();
  syncAlphabetDependentUi();
  setHelp(`Alphabet updated: ${formatSymbols(state.alphabet) || '(empty)'}.`, 'warning');
}

function hasAlphabetRemovalImpact({ transitionSymbols, stackOperations }) {
  return transitionSymbols.length > 0 || stackOperations.length > 0;
}

async function confirmAlphabetRemoval(symbol, { transitionSymbols, stackOperations }) {
  return confirmRemovalWithHighlights({
    title: `Remove input symbol "${symbol}"?`,
    message: 'This will remove the highlighted references only.',
    items: [
      ...transitionSymbols.map(({ transitionId }) => ({
        target: formatTransitionReference(state, transitionId),
        detail: `Remove transition symbol "${symbol}"`,
      })),
      ...stackOperations.map(({ transitionId, operationIndex, operation }) =>
        formatPdaImpactItem(transitionId, operationIndex, operation, 'Remove stack operation')),
    ],
    transitionIds: [
      ...transitionSymbols.map(({ transitionId }) => transitionId),
    ],
    operationImpacts: stackOperations,
    inputSymbols: [symbol],
  });
}

async function confirmStackAlphabetRemoval(symbol, affectedOperations) {
  return confirmRemovalWithHighlights({
    title: `Remove stack symbol "${symbol}"?`,
    message: 'This will remove affected stack operations. Transitions will stay.',
    items: affectedOperations.map(({ transitionId, operationIndex, operation }) =>
      formatPdaImpactItem(transitionId, operationIndex, operation, 'Remove stack operation')),
    operationImpacts: affectedOperations,
  });
}

async function confirmTapeAlphabetRemoval(symbol, impact) {
  return confirmRemovalWithHighlights({
    title: `Remove tape symbol "${symbol}"?`,
    message: 'This will apply the listed dependent changes. Transitions will stay.',
    items: [
      ...(impact.removesInputSymbol ? [{
        target: 'Input alphabet Σ',
        detail: `Remove input symbol "${symbol}"`,
      }] : []),
      ...(impact.replacesBlankSymbol ? [{
        target: 'Blank symbol B',
        detail: 'Clear blank symbol; select a new blank before running the TM',
      }] : []),
      ...impact.tapeOperations.map(
        ({ transitionId, operationIndex, operation }) => ({
          target: formatTransitionReference(state, transitionId),
          detail: `Remove tape operation ${operationIndex + 1}: ${formatTmOperation(operation)}`,
        }),
      ),
    ],
    operationImpacts: impact.tapeOperations,
    inputSymbols: impact.removesInputSymbol ? [symbol] : [],
    tapeSymbols: [symbol],
    fieldNames: impact.replacesBlankSymbol ? ['blankSymbol'] : [],
  });
}

function formatPdaImpactItem(transitionId, operationIndex, operation, action) {
  return {
    target: formatTransitionReference(state, transitionId),
    detail: `${action} ${operationIndex + 1}: ${formatPdaOperationForActivity(operation)}`,
  };
}

function formatPdaOperationForActivity({ input, pop, push }) {
  return `input ${input}, pop ${pop}, push ${push || pdaEpsilon}`;
}

async function confirmRemovalWithHighlights({
  title,
  message,
  items,
  stateIds = [],
  transitionIds = [],
  operationImpacts = [],
  inputSymbols = [],
  tapeSymbols = [],
  fieldNames = [],
}) {
  clearDeleteImpactHighlights();
  validationHighlights.suspended = true;
  new Set(stateIds).forEach((id) => deleteImpactHighlights.stateIds.add(id));
  new Set(transitionIds).forEach((id) => deleteImpactHighlights.transitionIds.add(id));
  operationImpacts.forEach(({ transitionId, operationIndex }) => {
    deleteImpactHighlights.operationKeys.add(getOperationKey(transitionId, operationIndex));
  });
  inputSymbols.forEach((symbol) => deleteImpactHighlights.inputSymbols.add(symbol));
  tapeSymbols.forEach((symbol) => deleteImpactHighlights.tapeSymbols.add(symbol));
  fieldNames.forEach((field) => deleteImpactHighlights.fieldNames.add(field));
  renderHighlightLayers();
  renderDeleteImpactFieldHighlights();

  const confirmed = await activity.showConfirm({ title, message, items });

  clearDeleteImpactHighlights();
  validationHighlights.suspended = false;
  renderHighlightLayers();
  renderDeleteImpactFieldHighlights();
  if (!confirmed) {
    setHelp('Action canceled. No changes were made.');
  }

  return confirmed;
}

function renderAlphabetEditor() {
  const container = document.querySelector('#alphabet-chips');
  container.innerHTML = '';

  state.alphabet.forEach((symbol) => {
    const chip = document.createElement('span');
    chip.className = 'alphabet-chip';
    chip.dataset.inputSymbol = symbol;

    const text = document.createElement('span');
    text.textContent = symbol;

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'alphabet-chip-remove';
    removeButton.setAttribute('aria-label', `Remove ${symbol}`);
    removeButton.textContent = '×';
    removeButton.addEventListener('click', () => removeAlphabetSymbol(symbol));

    chip.append(text, removeButton);
    container.appendChild(chip);
  });

  renderDfaDefinition();
}

function syncAlphabetDependentUi() {
  if (state.contextTarget?.type !== 'transition') return;

  const transition = findTransition(state.contextTarget.id);
  if (transition) renderTransitionSymbolOptions(transition);
}

function showAlphabetError(message) {
  const errorElement = document.querySelector('#alphabet-error');
  errorElement.textContent = message;
  errorElement.hidden = !message;
  document.querySelector('#alphabet-editor').classList.toggle('has-error', Boolean(message));
}

document.querySelector('#reset-graph').addEventListener('click', () => {
  stopExecution();
  execution.session = null;
  execution.log = [];
  clearValidationHighlights();
  state.states = [];
  state.transitions = [];
  state.selectedTransitionId = null;
  state.viewport = { x: 0, y: 0, width: 900, height: 560 };
  closeContextMenu();
  render();
  recordEditorHistory();
  renderInputProgress(Array.from(runnerInput.value), 0);
  runLogText.textContent = 'Graph reset. Ready to validate.';
  setExecutionResult('ready', 'Ready');
  setHelp('Canvas reset. Drag elements from the palette.', 'warning');
});

document.querySelector('#fit-view').addEventListener('click', () => {
  fitViewportToBoard();
});

undoButton.addEventListener('click', undoEdit);
redoButton.addEventListener('click', redoEdit);

document.querySelector('#save-json').addEventListener('click', () => {
  const blob = new Blob([serializeAutomaton(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `automata-${state.selectedType.toLowerCase()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  setHelp('Automaton saved as JSON.', 'success');
});

document.querySelector('#load-json').addEventListener('click', () => {
  loadJsonInput.click();
});

loadJsonInput.addEventListener('change', async () => {
  const [file] = loadJsonInput.files;
  loadJsonInput.value = '';
  if (!file) return;

  try {
    const loaded = parseAutomatonJson(await file.text(), automataTypes);
    applyLoadedAutomaton(loaded);
    runLogText.textContent = `Loaded ${file.name}.`;
    setExecutionResult('ready', 'Ready');
    setHelp(`Loaded ${file.name}.`, 'success');
  } catch (error) {
    runLogText.textContent = `Load failed: ${error.message}`;
    setExecutionResult('invalid', 'Load Error');
    setHelp('JSON load failed. The current graph was not changed.', 'error');
  }
});

document.querySelector('#run-dfa').addEventListener('click', () => {
  if (!canAdvanceExecutionFrame()) {
    if (!prepareExecution()) return;
  }
  startAutoExecution();
});

document.querySelector('#step-dfa').addEventListener('click', () => {
  if (!canAdvanceExecutionFrame()) {
    if (!prepareExecution()) return;
    return;
  }
  stopExecution();
  advanceExecution();
});

previousStepButton.addEventListener('click', previousExecutionStep);

executionSpeed.addEventListener('input', () => {
  executionSpeedValue.value = `${Number(executionSpeed.value).toFixed(2).replace(/\.?0+$/, '')}×`;
  if (execution.timerId !== null) startAutoExecution();
});

document.querySelector('#stop-dfa').addEventListener('click', () => {
  stopExecution();
  setEditorLocked(false);
  execution.session = null;
  execution.log = [];
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  clearExecutionVisuals();
  renderInputProgress(Array.from(runnerInput.value), 0, null);
  if (state.selectedType === 'PDA') renderPdaStackViewer();
  if (state.selectedType === 'TM') {
    renderTmTapeViewer();
    renderTmExecutionConfiguration();
  }
  runLogText.textContent = 'Execution stopped.';
  setExecutionResult('ready', 'Stopped');
  updateExecutionControls();
});

runnerInput.addEventListener('input', () => {
  stopExecution();
  execution.session = null;
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  updateExecutionControls();
  clearValidationHighlights();
  clearExecutionVisuals();
  renderInputProgress(Array.from(runnerInput.value), 0);
  if (state.selectedType === 'PDA') renderPdaStackViewer();
  if (state.selectedType === 'TM') {
    renderTmTapeViewer();
    renderTmExecutionConfiguration();
  }
  runLogText.textContent = 'Input changed. Ready to validate.';
  setExecutionResult('ready', 'Ready');
});

function prepareExecution() {
  stopExecution();
  setEditorLocked(false);
  execution.session = null;
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  clearExecutionVisuals();
  updateExecutionControls();

  if (!supportsAutomatonRuntime(state.selectedType)) {
    runLogText.textContent = `${state.selectedType} execution is not implemented yet.`;
    setExecutionResult('unknown', 'Unavailable');
    return false;
  }

  const automatonResult = validateAutomaton(state.selectedType, state);
  const inputResult = validateDfaInput(runnerInput.value, state.alphabet);
  const errors = [...automatonResult.errors, ...inputResult.errors];

  if (errors.length > 0) {
    applyValidationHighlights(errors, inputResult.symbols, automatonResult.warnings);
    runLogText.textContent = errors
      .map((error, index) => `${index + 1}. ${error.message}`)
      .join('\n');
    setHelp(`${state.selectedType} validation failed with ${errors.length} error${errors.length === 1 ? '' : 's'}.`, 'error');
    setExecutionResult('invalid', 'Invalid');
    return false;
  }

  applyValidationHighlights([], inputResult.symbols, automatonResult.warnings);
  execution.session = createAutomatonExecution(
    state.selectedType,
    state,
    inputResult.symbols,
  );
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  const initialPresentation = createInitialPresentation(
    state.selectedType,
    execution.session,
    getStateLabel,
  );
  execution.stateFrameIds = initialPresentation.stateFrameIds;
  execution.pendingFrames = initialPresentation.frames;
  execution.log = [formatExecutionStartLog(
    state.selectedType,
    execution.session,
    execution.stateFrameIds,
    getStateLabel,
  )];
  (automatonResult.warnings ?? []).forEach(({ message }) => execution.log.push(`Warning: ${message}`));
  setEditorLocked(true);
  setExecutionResult('running', 'Running');
  renderExecutionState();
  if (state.selectedType === 'PDA') {
    renderPdaStackViewer(
      toStackViewerConfigurations(execution.session.configurations, getStateLabel),
      '1 active configuration',
    );
  }
  setHelp(`${state.selectedType} execution started.`, 'info');
  updateExecutionControls();
  return true;
}

function advanceExecution() {
  const session = execution.session;
  if (!session) return;

  execution.steps.push({
    session: captureExecutionSession(session),
    logLength: execution.log.length,
    phase: execution.phase,
    transitionFrame: copyTransitionFrame(execution.transitionFrame),
    stateFrameIds: execution.stateFrameIds ? [...execution.stateFrameIds] : null,
    pendingFrames: execution.pendingFrames.map(copyPresentationFrame),
  });

  if (execution.pendingFrames.length === 0 && session.status === 'running') {
    const symbolIndex = session.inputIndex;
    const result = stepAutomatonExecution(state.selectedType, session);
    execution.pendingFrames.push(...createStepPresentationFrames({
      type: state.selectedType,
      result,
      symbolIndex,
      session,
      getStateLabel,
    }));
  }

  const frame = execution.pendingFrames.shift();
  if (frame) applyPresentationFrame(frame);

  renderExecutionState();
  updateExecutionControls();
}

function canAdvanceExecutionFrame() {
  return Boolean(
    execution.session &&
    (execution.session.status === 'running' || execution.pendingFrames.length > 0),
  );
}

function applyPresentationFrame(frame) {
  execution.phase = frame.phase;
  execution.stateFrameIds = frame.phase === 'state' ? [...frame.stateIds] : null;
  execution.transitionFrame = frame.phase === 'transition'
    ? {
        stateIds: [...frame.stateIds],
        transitionIds: [...frame.transitionIds],
        symbolIndex: frame.symbolIndex,
        kind: frame.kind,
      }
    : null;
  if (state.selectedType === 'PDA' && frame.configurations) {
    const count = frame.configurations.length;
    renderPdaStackViewer(
      toStackViewerConfigurations(frame.configurations, getStateLabel),
      `${count} active configuration${count === 1 ? '' : 's'}`,
    );
  }
  if (frame.logMessage) execution.log.push(frame.logMessage);
  if (frame.finalize) finishExecutionPresentation();
}

function finishExecutionPresentation() {
  const session = execution.session;
  if (!session) return;
  if (session.status === 'completed') {
    if (state.selectedType === 'TM') {
      const outcome = getTmComputationPresentation(session);
      execution.log.push(outcome.logMessage);
      setHelp(outcome.helpMessage, outcome.helpType);
      setExecutionResult(outcome.badgeStatus, outcome.badgeText);
    } else {
      execution.log.push(session.accepted ? 'Accepted.' : 'Rejected.');
      setHelp(
        session.accepted ? 'Input accepted.' : 'Input rejected.',
        session.accepted ? 'success' : 'error',
      );
      setExecutionResult(
        session.accepted ? 'accepted' : 'rejected',
        session.accepted ? 'Accepted' : 'Rejected',
      );
    }
  } else if (session.status === 'limit') {
    const limitDescription = state.selectedType === 'TM'
      ? 'maximum steps'
      : formatPdaLimitReasons(session.limitReasons);
    execution.log.push(`Unknown: execution limit reached (${limitDescription}).`);
    setHelp('Execution result is unknown because an execution limit was reached.', 'warning');
    setExecutionResult('unknown', 'Unknown');
  } else if (session.status === 'error') {
    execution.log.push('Execution failed: no matching transition.');
    setHelp('Execution failed.', 'error');
    setExecutionResult('invalid', 'Error');
  }
  stopExecution();
  setEditorLocked(false);
}

function startAutoExecution() {
  stopExecution();
  const interval = 700 / Number(executionSpeed.value);
  execution.timerId = window.setInterval(advanceExecution, interval);
}

function previousExecutionStep() {
  if (!execution.session || execution.steps.length === 0) return;
  stopExecution();
  const previous = execution.steps.pop();
  restoreExecutionSession(execution.session, previous.session);
  execution.log.length = previous.logLength;
  execution.phase = previous.phase;
  execution.transitionFrame = copyTransitionFrame(previous.transitionFrame);
  execution.stateFrameIds = previous.stateFrameIds ? [...previous.stateFrameIds] : null;
  execution.pendingFrames = previous.pendingFrames.map(copyPresentationFrame);
  setEditorLocked(true);
  renderExecutionState();
  if (state.selectedType === 'PDA') {
    renderPdaStackViewer(
      toStackViewerConfigurations(
        execution.session.configurations,
        getStateLabel,
      ),
      `${execution.session.configurations.length} active configuration${execution.session.configurations.length === 1 ? '' : 's'}`,
    );
  }
  setHelp('Moved to the previous execution step.');
  updateExecutionControls();
}

function updateExecutionControls() {
  previousStepButton.disabled = !execution.session || execution.steps.length === 0;
}

function stopExecution() {
  if (execution.timerId !== null) {
    window.clearInterval(execution.timerId);
    execution.timerId = null;
  }
}

function isEditorLocked() {
  return graphCanvas.classList.contains('is-editor-locked');
}

function setEditorLocked(locked) {
  graphCanvas.classList.toggle('is-editor-locked', locked);
  graphCanvas.setAttribute('aria-readonly', String(locked));
  document.querySelector('#automata-type').disabled = locked;
  document.querySelector('#reset-graph').disabled = locked;
  document.querySelector('#load-json').disabled = locked;
  alphabetSymbolInput.disabled = locked;
  stackAlphabetInput.disabled = locked;
  initialStackSymbolInput.disabled = locked;
  tapeAlphabetInput.disabled = locked;
  blankSymbolInput.disabled = locked;
  runnerInput.disabled = locked;
  document
    .querySelectorAll('.alphabet-chip-remove')
    .forEach((button) => { button.disabled = locked; });
  document.querySelectorAll('.palette-item').forEach((item) => {
    item.draggable = !locked;
    item.classList.toggle('is-disabled', locked);
    item.setAttribute('aria-disabled', String(locked));
  });

  if (locked) closeContextMenu();
  updateHistoryButtons();
}

function applyLoadedAutomaton(loaded) {
  stopExecution();
  setEditorLocked(false);
  execution.session = null;
  execution.log = [];
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  clearExecutionVisuals();
  clearValidationHighlights();

  state.selectedType = loaded.selectedType;
  state.alphabet = loaded.alphabet;
  state.stackAlphabet = loaded.stackAlphabet ?? [];
  state.initialStackSymbol = loaded.initialStackSymbol ?? '';
  state.tapeAlphabet = loaded.tapeAlphabet ?? [];
  state.blankSymbol = loaded.blankSymbol ?? '';
  state.states = loaded.states;
  state.transitions = loaded.transitions;
  state.viewport = loaded.viewport;
  state.contextTarget = null;
  state.contextMenuAnchor = null;
  state.selectedTransitionId = null;
  state.nodeDrag = null;
  state.transitionDrag = null;
  state.controlPointDrag = null;
  state.endpointDrag = null;
  state.startArrowDrag = null;
  state.panDrag = null;
  state.suppressNextClick = false;

  reindexGraphElements(state);
  closeContextMenu();
  document.querySelector('#automata-type').value = state.selectedType;
  document.querySelector('#canvas-type').textContent = state.selectedType;
  renderAlphabetEditor();
  render();
  renderInputProgress(Array.from(runnerInput.value), 0);
  recordEditorHistory();
  updateExecutionControls();
}

function recordEditorHistory() {
  if (execution.session) {
    stopExecution();
    execution.session = null;
    execution.steps = [];
    execution.phase = 'state';
    execution.transitionFrame = null;
    execution.stateFrameIds = null;
    execution.pendingFrames = [];
    clearExecutionVisuals();
    updateExecutionControls();
    setExecutionResult('ready', 'Ready');
  }
  commitEditorHistory(editorHistory, state);
  updateHistoryButtons();
}

function undoEdit() {
  if (isEditorLocked()) return;
  const snapshot = undoEditorHistory(editorHistory);
  if (!snapshot) return;
  restoreEditorSnapshot(snapshot, 'Undo complete.');
}

function redoEdit() {
  if (isEditorLocked()) return;
  const snapshot = redoEditorHistory(editorHistory);
  if (!snapshot) return;
  restoreEditorSnapshot(snapshot, 'Redo complete.');
}

function restoreEditorSnapshot(snapshot, message) {
  stopExecution();
  setEditorLocked(false);
  execution.session = null;
  execution.log = [];
  execution.steps = [];
  execution.phase = 'state';
  execution.transitionFrame = null;
  execution.stateFrameIds = null;
  execution.pendingFrames = [];
  clearExecutionVisuals();
  clearValidationHighlights();

  state.selectedType = snapshot.selectedType;
  state.alphabet = snapshot.alphabet;
  state.stackAlphabet = snapshot.stackAlphabet ?? [];
  state.initialStackSymbol = snapshot.initialStackSymbol ?? '';
  state.tapeAlphabet = snapshot.tapeAlphabet ?? [];
  state.blankSymbol = snapshot.blankSymbol ?? '';
  state.states = snapshot.states;
  state.transitions = snapshot.transitions;
  state.contextTarget = null;
  state.contextMenuAnchor = null;
  state.selectedTransitionId = null;
  state.nodeDrag = null;
  state.transitionDrag = null;
  state.controlPointDrag = null;
  state.endpointDrag = null;
  state.startArrowDrag = null;
  state.panDrag = null;
  state.suppressNextClick = false;

  closeContextMenu();
  document.querySelector('#automata-type').value = state.selectedType;
  document.querySelector('#canvas-type').textContent = state.selectedType;
  renderAlphabetEditor();
  render();
  renderInputProgress(Array.from(runnerInput.value), 0);
  runLogText.textContent = message;
  setExecutionResult('ready', 'Ready');
  setHelp(message);
  updateHistoryButtons();
  updateExecutionControls();
}

function updateHistoryButtons() {
  const locked = isEditorLocked();
  undoButton.disabled = locked || !canUndoEditorHistory(editorHistory);
  redoButton.disabled = locked || !canRedoEditorHistory(editorHistory);
}

function handleHistoryShortcut(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || isEditorLocked()) return;
  // Preserve native text editing undo, but do not suppress graph history while
  // a select retains focus. Clicking/dragging the SVG canvas does not
  // necessarily move focus away from the automaton type selector.
  if (event.target.matches('input, textarea, [contenteditable="true"]')) return;

  const key = event.key.toLowerCase();
  if (key === 'z' && event.shiftKey) {
    event.preventDefault();
    redoEdit();
  } else if (key === 'z') {
    event.preventDefault();
    undoEdit();
  } else if (key === 'y') {
    event.preventDefault();
    redoEdit();
  }
}

function renderExecutionState() {
  const session = execution.session;
  if (!session) return;

  clearExecutionVisuals();
  const isTransitionFrame = execution.phase === 'transition';
  const visibleStateIds = isTransitionFrame
    ? execution.transitionFrame?.stateIds ?? []
    : execution.stateFrameIds ?? getActiveStateIds(session);
  const currentNodes = visibleStateIds
    .map((id) => nodeLayer.querySelector(`[data-id="${id}"]`))
    .filter(Boolean);
  currentNodes.forEach((node) => node.classList.add('is-execution-current'));

  const visibleTransitionIds = isTransitionFrame
    ? execution.transitionFrame?.transitionIds ?? []
    : [];
  visibleTransitionIds.forEach((transitionId) => {
    const edge = edgeLayer.querySelector(`[data-id="${transitionId}"]`);
    edge?.classList.add('is-execution-active');
    if (execution.transitionFrame?.kind === 'epsilon') {
      edge?.classList.add('is-execution-epsilon');
    }
  });

  if (
    !isTransitionFrame &&
    session.status === 'completed' &&
    execution.pendingFrames.length === 0
  ) {
    currentNodes.forEach((node) => {
      const automataState = findState(node.dataset.id);
      if (session.accepted) {
        if (automataState?.isAccept) node.classList.add('is-execution-accepted');
      } else {
        node.classList.add('is-execution-rejected');
      }
    });
  }

  const highlightedInputIndex = isTransitionFrame
    ? execution.transitionFrame?.symbolIndex ?? null
    : null;
  renderInputProgress(
    session.inputSymbols,
    session.inputIndex,
    highlightedInputIndex,
  );
  if (state.selectedType === 'TM') renderTmTapeViewer(session);
  renderTmExecutionConfiguration(session);
  runLogText.textContent = execution.log.join('\n\n');
}

function clearExecutionVisuals() {
  graphCanvas
    .querySelectorAll('.is-execution-current, .is-execution-active, .is-execution-epsilon, .is-execution-accepted, .is-execution-rejected')
    .forEach((element) => element.classList.remove(
      'is-execution-current',
      'is-execution-active',
      'is-execution-epsilon',
      'is-execution-accepted',
      'is-execution-rejected',
    ));
}

function renderInputProgress(symbols, inputIndex, highlightedInputIndex = inputIndex) {
  inputProgress.innerHTML = '';
  if (symbols.length === 0) {
    inputProgress.textContent = 'ε';
    return;
  }

  const highlightedIndices = new Set(
    Array.isArray(highlightedInputIndex)
      ? highlightedInputIndex
      : [highlightedInputIndex].filter(Number.isInteger),
  );
  symbols.forEach((symbol, index) => {
    const element = document.createElement('span');
    element.className = [
      index < inputIndex ? 'is-consumed' : '',
      highlightedIndices.has(index) ? 'is-next' : '',
      isValidationHighlightsVisible() && validationHighlights.inputIndices.has(index) ? 'is-validation-error' : '',
    ].filter(Boolean).join(' ');
    element.textContent = symbol;
    inputProgress.appendChild(element);
  });
}

function applyValidationHighlights(errors, inputSymbols, warnings = []) {
  clearValidationHighlights();
  collectValidationHighlights(
    validationHighlights,
    errors,
    warnings,
    state.states,
  );

  renderValidationFieldHighlights();
  if (state.contextTarget?.type === 'transition') {
    const transition = findTransition(state.contextTarget.id);
    if (transition && state.selectedType === 'TM') {
      tmOperationPanel.render(transition.tapeOperations);
    } else if (transition && state.selectedType === 'PDA') {
      pdaOperationPanel.render(transition.stackOperations);
    }
  }
  renderEdges();
  renderNodes();
  renderDfaDefinition();
  renderInputProgress(inputSymbols, 0);
  if (state.selectedType === 'TM') renderTmTapeViewer();
}

function clearValidationHighlights() {
  clearDeleteImpactHighlights();
  resetValidationHighlights(validationHighlights);
  document
    .querySelectorAll('.is-validation-error, .is-validation-warning')
    .forEach((element) => element.classList.remove('is-validation-error', 'is-validation-warning'));
  renderValidationFieldHighlights();
}

function isOperationDeleteImpact(transitionId, operationIndex) {
  return deleteImpactHighlights.operationKeys.has(getOperationKey(transitionId, operationIndex));
}

function isOperationValidationError(transitionId, operationIndex) {
  return hasOperationError(
    validationHighlights,
    transitionId,
    operationIndex,
  );
}

function isOperationValidationWarning(transitionId, operationIndex) {
  return hasOperationWarning(
    validationHighlights,
    transitionId,
    operationIndex,
  );
}

function isOperationFieldValidationError(transitionId, operationIndex, field) {
  return hasOperationFieldError(
    validationHighlights,
    transitionId,
    operationIndex,
    field,
  );
}

function isTransitionFieldValidationError(transitionId, field) {
  return hasTransitionFieldError(validationHighlights, transitionId, field);
}

function isTransitionEndpointValidationError(transitionId, endpoint) {
  return hasTransitionEndpointError(
    validationHighlights,
    transitionId,
    endpoint,
  );
}

function isMissingTransitionValidationError(stateId, symbol) {
  return hasMissingTransitionError(
    validationHighlights,
    stateId,
    symbol,
  );
}

function renderValidationFieldHighlights() {
  runnerInput.classList.toggle(
    'is-validation-error',
    isValidationHighlightsVisible() &&
    validationHighlights.inputIndices.size > 0,
  );
  document.querySelectorAll('[data-input-symbol]').forEach((chip) => {
    chip.classList.toggle(
      'is-validation-error',
      isValidationHighlightsVisible() &&
      validationHighlights.inputSymbols.has(chip.dataset.inputSymbol),
    );
  });
  document.querySelectorAll('[data-tape-symbol]').forEach((chip) => {
    chip.classList.toggle(
      'is-validation-error',
      isValidationHighlightsVisible() &&
      validationHighlights.tapeSymbols.has(chip.dataset.tapeSymbol),
    );
  });
  const invalidInitialStackSymbol =
    isValidationHighlightsVisible() &&
    validationHighlights.fieldNames.has('initialStackSymbol');
  initialStackSymbolInput.classList.toggle(
    'is-validation-error',
    invalidInitialStackSymbol,
  );
  document.querySelector('#stack-alphabet-editor').classList.toggle(
    'is-validation-error',
    invalidInitialStackSymbol,
  );
  const invalidBlankSymbol =
    isValidationHighlightsVisible() &&
    validationHighlights.fieldNames.has('blankSymbol');
  blankSymbolInput.classList.toggle(
    'is-validation-error',
    invalidBlankSymbol,
  );
  document.querySelector('#tape-alphabet-editor').classList.toggle(
    'is-validation-error',
    invalidBlankSymbol ||
    validationHighlights.fieldNames.has('tapeAlphabet'),
  );
  const missingStartState =
    isValidationHighlightsVisible() &&
    validationHighlights.fieldNames.has('startState');
  document.querySelector('[data-tool="state"]').classList.toggle(
    'is-validation-error',
    missingStartState,
  );
  graphCanvas.classList.toggle('is-start-state-missing', missingStartState);
}

function isValidationHighlightsVisible() {
  return isValidationHighlightVisible(validationHighlights);
}

function renderHighlightLayers() {
  renderNodes();
  renderEdges();
  renderInputProgress(Array.from(runnerInput.value), 0);
}

function renderDeleteImpactFieldHighlights() {
  document.querySelectorAll('[data-input-symbol]').forEach((chip) => {
    chip.classList.toggle(
      'is-delete-impact',
      deleteImpactHighlights.inputSymbols.has(chip.dataset.inputSymbol),
    );
  });
  document.querySelectorAll('[data-tape-symbol]').forEach((chip) => {
    chip.classList.toggle(
      'is-delete-impact',
      deleteImpactHighlights.tapeSymbols.has(chip.dataset.tapeSymbol),
    );
  });
  const blankImpacted = deleteImpactHighlights.fieldNames.has('blankSymbol');
  blankSymbolInput.classList.toggle('is-delete-impact', blankImpacted);
  document.querySelector('#tape-alphabet-editor').classList.toggle(
    'is-delete-impact',
    blankImpacted || deleteImpactHighlights.tapeSymbols.size > 0,
  );
}

function clearDeleteImpactHighlights() {
  deleteImpactHighlights.stateIds.clear();
  deleteImpactHighlights.transitionIds.clear();
  deleteImpactHighlights.operationKeys.clear();
  deleteImpactHighlights.inputSymbols.clear();
  deleteImpactHighlights.tapeSymbols.clear();
  deleteImpactHighlights.fieldNames.clear();
  document
    .querySelectorAll('.is-delete-impact')
    .forEach((element) => element.classList.remove('is-delete-impact'));
}

function getStateLabel(stateId) {
  const automataState = findStateById(state, stateId);
  return automataState?.label ?? stateId;
}

document.querySelectorAll('.palette-item').forEach((item) => {
  item.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', item.dataset.tool);
    event.dataTransfer.effectAllowed = 'copy';
  });
});

graphCanvas.addEventListener('dragover', (event) => {
  event.preventDefault();
});

graphCanvas.addEventListener('drop', (event) => {
  event.preventDefault();
  if (isEditorLocked()) return;
  clearValidationHighlights();
  const tool = event.dataTransfer.getData('text/plain');
  const point = getSvgPoint(event);

  if (tool === 'state') {
    addState(point.x, point.y);
  }

  if (tool === 'transition') {
    addFloatingTransition(point.x, point.y);
  }
});

graphCanvas.addEventListener('click', () => {
  if (state.suppressNextClick) {
    state.suppressNextClick = false;
    return;
  }
  state.selectedTransitionId = null;
  renderEdges();
  closeContextMenu();
});

graphCanvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  closeContextMenu();
});

graphCanvas.addEventListener('wheel', (event) => {
  clearSelectedTransitionHandles();
  zoomViewport(event);
}, { passive: false });

graphCanvas.addEventListener('pointerdown', (event) => {
  startPanDrag(event);
});

window.addEventListener('pointermove', (event) => {
  updateNodeDrag(event);
  updateTransitionDrag(event);
  updateControlPointDrag(event);
  updateEndpointDrag(event);
  updateStartArrowDrag(event);
  updatePanDrag(event);
});

window.addEventListener('pointerup', () => {
  finishNodeDrag();
  finishTransitionDrag();
  finishControlPointDrag();
  finishEndpointDrag();
  finishStartArrowDrag();
  finishPanDrag();
});

window.addEventListener('resize', () => {
  if (!contextMenu.hidden && state.contextMenuAnchor) {
    positionContextMenu(state.contextMenuAnchor.x, state.contextMenuAnchor.y);
  }
});

contextMenu.addEventListener('submit', (event) => event.preventDefault());
contextMenu.addEventListener('change', (event) => {
  if (event.target.matches('.tm-operation-read, .tm-operation-write, .tm-operation-move')) {
    tmOperationPanel.handleChange(event);
    return;
  }
  if (event.target.matches('#context-start, #context-accept, #context-symbols input, .pda-operation-input, .pda-operation-pop, .pda-operation-push')) {
    pdaOperationPanel.handleChange(event);
    applyContextMenu();
  }
});

contextMenu.addEventListener(
  'focusin',
  (event) => pdaOperationPanel.handleFocusIn(event),
);

document.querySelector('#context-delete').addEventListener('click', () => {
  deleteContextTarget();
});

document.querySelector('#context-straighten').addEventListener('click', () => {
  straightenContextTransition();
});

function addState(x, y) {
  const index = state.states.length;
  const id = `node-${index}`;
  state.states.push({
    id,
    label: `q_${index}`,
    x,
    y,
    isStart: state.states.length === 0,
    isAccept: false,
    startAngle: Math.PI,
  });
  recordEditorHistory();
  render();
  setHelp(`${id} state added.`, 'success');
}

function addFloatingTransition(x, y) {
  const id = `edge-${state.transitions.length}`;
  state.transitions.push({
    id,
    from: null,
    to: null,
    symbols: state.alphabet.length > 0 ? [state.alphabet[0]] : [],
    ...(state.selectedType === 'PDA' ? { symbols: [], stackOperations: [] } : {}),
    ...(state.selectedType === 'TM' ? { symbols: [], tapeOperations: [] } : {}),
    x1: x - 80,
    y1: y,
    cx: x,
    cy: y,
    x2: x + 80,
    y2: y,
  });
  recordEditorHistory();
  render();
  setHelp(`${id} transition added. Endpoint editing will connect it to states later.`, 'success');
}

function render() {
  renderStackEditor();
  renderTapeEditor();
  renderValidationFieldHighlights();
  renderPdaStackViewer();
  renderTmTapeViewer(execution.session);
  renderTmExecutionConfiguration(execution.session);
  ensureReciprocalTransitionSeparation();
  updateSvgViewBox();
  renderBoardBoundary();
  renderEdges();
  renderNodes();
  document.querySelector('#state-count').textContent = `${state.states.length} states`;
  document.querySelector('#transition-count').textContent = `${state.transitions.length} transitions`;
  renderDfaDefinition();
}

function renderDfaDefinition() {
  renderFormalDefinition({
    state,
    container: dfaDefinition,
    statusElement: mathJaxStatus,
    typeElement: definitionType,
    isMissingTransitionError: (stateId, symbol) =>
      isValidationHighlightsVisible() &&
      isMissingTransitionValidationError(stateId, symbol),
  });
}

// Rendering is split by SVG layer so pointer-move handlers do not rebuild the
// entire graph on every frame.
function renderBoardBoundary() {
  const bounds = getBoardBounds();
  boardLayer.innerHTML = '';
  boardLayer.appendChild(
    createSvgElement('rect', {
      class: 'board-boundary',
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
    }),
  );
}

function renderEdges() {
  edgeLayer.innerHTML = '';

  state.transitions.forEach((transition) => {
    const geometry = getTransitionGeometry(transition);
    if (!geometry) return;

    const edgeGroup = createSvgElement('g', {
      class: getEdgeGroupClass(transition),
      'data-id': transition.id,
    });

    const path = createSvgElement('path', {
      class: 'edge',
      d: geometry.path,
    });
    const hitPath = createSvgElement('path', {
      class: 'edge-hit',
      d: geometry.path,
    });

    const label = createSvgElement('text', {
      class: 'edge-label',
      x: geometry.labelX,
      y: geometry.labelY,
    });
    if (state.selectedType === 'PDA') {
      renderPdaOperationLabel(label, transition);
    } else if (state.selectedType === 'TM') {
      renderTmOperationLabel(label, transition);
    } else {
      renderTransitionSymbolLabel(label, transition);
    }

    edgeGroup.append(hitPath, path, label);
    [
      { endpoint: 'from', x: transition.x1, y: transition.y1 },
      { endpoint: 'to', x: transition.x2, y: transition.y2 },
    ].forEach(({ endpoint, x, y }) => {
      if (
        !isValidationHighlightsVisible() ||
        !isTransitionEndpointValidationError(transition.id, endpoint)
      ) return;
      edgeGroup.appendChild(createSvgElement('circle', {
        class: 'endpoint-validation-marker is-validation-error',
        cx: x,
        cy: y,
        r: 9,
        'data-validation-endpoint': endpoint,
      }));
    });
    edgeGroup.addEventListener('pointerdown', (event) => {
      startTransitionDrag(event, transition.id);
    });
    edgeGroup.addEventListener('click', (event) => {
      event.stopPropagation();
      if (state.suppressNextClick) {
        state.suppressNextClick = false;
        return;
      }
      selectTransition(transition.id);
    });
    edgeGroup.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openContextMenu(event, 'transition', transition.id);
    });

    edgeLayer.appendChild(edgeGroup);
  });

  renderSelectedTransitionHandles();
}

function startTransitionDrag(event, id) {
  if (isEditorLocked()) return;
  if (event.button !== 0) return;
  clearValidationHighlights();

  const target = findTransition(id);
  if (!target) return;

  syncTransitionEndpoints(target);
  ensureTransitionControlPoint(target);
  // Moving an edge body forms a temporary group with its directly connected
  // nodes. Neighbouring edges update, but their opposite nodes do not cascade.
  const connectedNodes = [...new Set([target.from, target.to].filter(Boolean))]
    .map((nodeId) => findState(nodeId))
    .filter(Boolean)
    .map((automataState) => ({
      id: automataState.id,
      originX: automataState.x,
      originY: automataState.y,
    }));
  const transitionGeometryById = new Map();
  connectedNodes.forEach(({ id: nodeId }) => {
    const automataState = findState(nodeId);
    captureConnectedTransitionGeometry(automataState).forEach((geometry) => {
      if (!transitionGeometryById.has(geometry.id)) {
        transitionGeometryById.set(geometry.id, geometry);
      }
    });
  });

  const point = getSvgPoint(event);
  state.transitionDrag = {
    id,
    startX: point.x,
    startY: point.y,
    originX1: target.x1,
    originY1: target.y1,
    originCx: target.cx,
    originCy: target.cy,
    originX2: target.x2,
    originY2: target.y2,
    originFrom: target.from,
    originTo: target.to,
    snapFromId: null,
    snapToId: null,
    snapInvalid: false,
    connectedNodes,
    transitionGeometry: [...transitionGeometryById.values()],
    moved: false,
  };

  selectTransition(id);
  closeContextMenu();
  event.preventDefault();
  event.stopPropagation();
}

function updateTransitionDrag(event) {
  if (!state.transitionDrag) return;

  const target = findTransition(state.transitionDrag.id);
  if (!target) return;

  const point = getSvgPoint(event);
  const dx = point.x - state.transitionDrag.startX;
  const dy = point.y - state.transitionDrag.startY;

  if (Math.hypot(dx, dy) > 2) {
    state.transitionDrag.moved = true;
  }

  if (state.transitionDrag.connectedNodes.length === 0) {
    target.x1 = state.transitionDrag.originX1 + dx;
    target.y1 = state.transitionDrag.originY1 + dy;
    target.cx = state.transitionDrag.originCx + dx;
    target.cy = state.transitionDrag.originCy + dy;
    target.x2 = state.transitionDrag.originX2 + dx;
    target.y2 = state.transitionDrag.originY2 + dy;
    updateTransitionElement(target);
    updateTransitionHandles(target);
  } else {
    state.transitionDrag.connectedNodes.forEach((nodeOrigin) => {
      const automataState = findState(nodeOrigin.id);
      if (!automataState) return;

      automataState.x = nodeOrigin.originX + dx;
      automataState.y = nodeOrigin.originY + dy;
      updateNodeElement(automataState);
      updateStartArrowElement(automataState);
    });

    if (!state.transitionDrag.originFrom) {
      target.x1 = state.transitionDrag.originX1 + dx;
      target.y1 = state.transitionDrag.originY1 + dy;
    }
    if (!state.transitionDrag.originTo) {
      target.x2 = state.transitionDrag.originX2 + dx;
      target.y2 = state.transitionDrag.originY2 + dy;
    }

    state.transitionDrag.transitionGeometry.forEach((geometry) => {
      const transition = findTransition(geometry.id);
      if (!transition) return;

      if (geometry.isSelfLoop) {
        const automataState = findState(transition.from);
        if (!automataState) return;
        transition.cx = automataState.x + geometry.controlOffsetX;
        transition.cy = automataState.y + geometry.controlOffsetY;
        syncTransitionEndpoints(transition);
      } else {
        preserveTransitionBend(
          transition,
          geometry.bend.along,
          geometry.bend.normal,
        );
      }

      updateTransitionElement(transition);
      updateTransitionHandles(transition);
    });
  }

  updateTransitionBodySnapCandidates(target);
  scheduleBoardBoundaryRender();
}

function finishTransitionDrag() {
  if (!state.transitionDrag) return;

  const drag = state.transitionDrag;
  const target = findTransition(drag.id);
  let snappedIds = [];

  if (target && drag.moved && !drag.snapInvalid) {
    const bend = getTransitionBend(target);
    const nextFrom = drag.originFrom ?? drag.snapFromId;
    const nextTo = drag.originTo ?? drag.snapToId;

    if (!drag.originFrom && drag.snapFromId) {
      target.from = drag.snapFromId;
      snappedIds.push(drag.snapFromId);
    }
    if (!drag.originTo && drag.snapToId) {
      target.to = drag.snapToId;
      snappedIds.push(drag.snapToId);
    }

    if (target.from && target.from === target.to) {
      setStableSelfLoopControlPoint(target, findState(target.from), target.cx, target.cy);
      syncTransitionEndpoints(target);
    } else if (nextFrom || nextTo) {
      preserveTransitionBend(target, bend.along, bend.normal);
    }
  }

  if (drag.moved) {
    state.suppressNextClick = true;
    state.selectedTransitionId = null;
    setHelp(
      drag.snapInvalid
        ? `${drag.id} already has a transition for that directed node pair.`
        : snappedIds.length > 0
          ? `${drag.id} connected to ${[...new Set(snappedIds)].join(' and ')}.`
          : `${drag.id} transition moved.`,
    );
  }

  clearEndpointSnapCandidateHighlight();
  state.transitionDrag = null;
  ensureReciprocalTransitionSeparation();
  if (drag.moved) recordEditorHistory();
  renderEdges();
  if (drag.moved) renderDfaDefinition();
  scheduleBoardBoundaryRender();
}

function updateTransitionBodySnapCandidates(transition) {
  const drag = state.transitionDrag;
  if (!drag) return;

  const fromCandidate = drag.originFrom
    ? null
    : findNearestState(transition.x1, transition.y1, endpointSnapDistancePx);
  const toCandidate = drag.originTo
    ? null
    : findNearestState(transition.x2, transition.y2, endpointSnapDistancePx);
  const proposedFrom = drag.originFrom ?? fromCandidate?.id ?? null;
  const proposedTo = drag.originTo ?? toCandidate?.id ?? null;
  const isDuplicate = Boolean(
    proposedFrom &&
    proposedTo &&
    state.transitions.some(
      (other) =>
        other.id !== transition.id &&
        other.from === proposedFrom &&
        other.to === proposedTo,
    ),
  );

  drag.snapFromId = fromCandidate?.id ?? null;
  drag.snapToId = toCandidate?.id ?? null;
  drag.snapInvalid = isDuplicate;

  clearEndpointSnapCandidateHighlight();
  [fromCandidate, toCandidate].filter(Boolean).forEach((candidate) => {
    nodeLayer
      .querySelector(`[data-id="${candidate.id}"]`)
      ?.classList.add(isDuplicate ? 'is-snap-invalid' : 'is-snap-candidate');
  });
}

function renderSelectedTransitionHandles() {
  const transition = findTransition(state.selectedTransitionId);
  if (!transition) return;
  ensureTransitionControlPoint(transition);

  const handleGroup = createSvgElement('g', {
    class: 'transition-handles',
    'data-handles-for': transition.id,
  });

  const guide = createSvgElement('path', {
    class: 'control-guide',
    d: `M ${transition.x1} ${transition.y1} L ${transition.cx} ${transition.cy} L ${transition.x2} ${transition.y2}`,
  });
  const handle = createSvgElement('circle', {
    class: 'control-handle',
    cx: transition.cx,
    cy: transition.cy,
    r: 8,
  });
  const handleHit = createSvgElement('circle', {
    class: 'control-handle-hit',
    cx: transition.cx,
    cy: transition.cy,
    r: 1,
  });
  const startHandle = createSvgElement('circle', {
    class: [
      'endpoint-handle',
      isValidationHighlightsVisible() &&
      isTransitionEndpointValidationError(transition.id, 'from')
        ? 'is-validation-error'
        : '',
    ].filter(Boolean).join(' '),
    cx: transition.x1,
    cy: transition.y1,
    r: 7,
    'data-endpoint': 'start',
  });
  const startHandleHit = createSvgElement('circle', {
    class: 'endpoint-handle-hit',
    cx: transition.x1,
    cy: transition.y1,
    r: 1,
    'data-endpoint-hit': 'start',
  });
  const endHandle = createSvgElement('circle', {
    class: [
      'endpoint-handle',
      isValidationHighlightsVisible() &&
      isTransitionEndpointValidationError(transition.id, 'to')
        ? 'is-validation-error'
        : '',
    ].filter(Boolean).join(' '),
    cx: transition.x2,
    cy: transition.y2,
    r: 7,
    'data-endpoint': 'end',
  });
  const endHandleHit = createSvgElement('circle', {
    class: 'endpoint-handle-hit',
    cx: transition.x2,
    cy: transition.y2,
    r: 1,
    'data-endpoint-hit': 'end',
  });

  handle.addEventListener('pointerdown', (event) => {
    startControlPointDrag(event, transition.id);
  });
  handleHit.addEventListener('pointerdown', (event) => {
    startControlPointDrag(event, transition.id);
  });
  startHandle.addEventListener('pointerdown', (event) => {
    startEndpointDrag(event, transition.id, 'start');
  });
  startHandleHit.addEventListener('pointerdown', (event) => {
    startEndpointDrag(event, transition.id, 'start');
  });
  endHandle.addEventListener('pointerdown', (event) => {
    startEndpointDrag(event, transition.id, 'end');
  });
  endHandleHit.addEventListener('pointerdown', (event) => {
    startEndpointDrag(event, transition.id, 'end');
  });

  handleGroup.append(
    guide,
    handleHit,
    startHandleHit,
    endHandleHit,
    startHandle,
    endHandle,
    handle,
  );
  edgeLayer.appendChild(handleGroup);
}

function selectTransition(id) {
  if (state.selectedTransitionId === id) return;
  state.selectedTransitionId = id;
  renderEdges();
}

function dismissTransitionHandlesOnOtherEvent(event) {
  const target = event.target;
  const isHandleInteraction = event.button === 0 && target.closest?.('.transition-handles');
  const isLeftEdgeClick = event.button === 0 && target.closest?.('.edge-group');
  if (isHandleInteraction || isLeftEdgeClick) return;

  clearSelectedTransitionHandles();
}

function clearSelectedTransitionHandles() {
  if (state.selectedTransitionId === null) return;

  state.selectedTransitionId = null;
  renderEdges();
  if (execution.session) renderExecutionState();
}

function startControlPointDrag(event, id) {
  if (isEditorLocked()) return;
  if (event.button !== 0) return;
  clearValidationHighlights();

  const target = findTransition(id);
  if (!target) return;

  ensureTransitionControlPoint(target);
  const point = getSvgPoint(event);
  state.controlPointDrag = {
    id,
    startX: point.x,
    startY: point.y,
    originCx: target.cx,
    originCy: target.cy,
    moved: false,
  };

  state.selectedTransitionId = id;
  closeContextMenu();
  event.preventDefault();
  event.stopPropagation();
}

function updateControlPointDrag(event) {
  if (!state.controlPointDrag) return;

  const target = findTransition(state.controlPointDrag.id);
  if (!target) return;

  const point = getSvgPoint(event);
  const dx = point.x - state.controlPointDrag.startX;
  const dy = point.y - state.controlPointDrag.startY;

  if (Math.hypot(dx, dy) > 2) {
    state.controlPointDrag.moved = true;
  }

  target.cx = state.controlPointDrag.originCx + dx;
  target.cy = state.controlPointDrag.originCy + dy;
  updateTransitionElement(target);
  updateTransitionHandles(target);
  scheduleBoardBoundaryRender();
}

function finishControlPointDrag() {
  if (!state.controlPointDrag) return;

  if (state.controlPointDrag.moved) {
    state.suppressNextClick = true;
    setHelp(`${state.controlPointDrag.id} curve adjusted.`);
  }

  const curveWasMoved = state.controlPointDrag.moved;
  state.controlPointDrag = null;
  if (curveWasMoved) {
    ensureReciprocalTransitionSeparation();
    recordEditorHistory();
    renderEdges();
  }
}

function startEndpointDrag(event, id, endpoint) {
  if (isEditorLocked()) return;
  if (event.button !== 0) return;
  clearValidationHighlights();

  const target = findTransition(id);
  if (!target) return;

  syncTransitionEndpoints(target);
  ensureTransitionControlPoint(target);
  // Store curvature before detaching the endpoint. The same local bend is
  // restored throughout the drag and after snapping to a node.
  const bend = getTransitionBend(target);
  const originConnection = endpoint === 'start' ? target.from : target.to;
  const oppositeConnection = endpoint === 'start' ? target.to : target.from;
  const originWasSelfLoop =
    originConnection !== null && originConnection === oppositeConnection;
  if (endpoint === 'start') {
    target.from = null;
  } else {
    target.to = null;
  }

  const point = getSvgPoint(event);
  state.endpointDrag = {
    id,
    endpoint,
    originConnection,
    originWasSelfLoop,
    snapCandidateId: null,
    snapCandidateInvalid: false,
    startX: point.x,
    startY: point.y,
    originX1: target.x1,
    originY1: target.y1,
    originCx: target.cx,
    originCy: target.cy,
    originX2: target.x2,
    originY2: target.y2,
    bendAlong: bend.along,
    bendNormal: bend.normal,
    moved: false,
  };

  state.selectedTransitionId = id;
  closeContextMenu();
  event.preventDefault();
  event.stopPropagation();
}

function updateEndpointDrag(event) {
  if (!state.endpointDrag) return;

  const target = findTransition(state.endpointDrag.id);
  if (!target) return;

  const point = getSvgPoint(event);
  const dx = point.x - state.endpointDrag.startX;
  const dy = point.y - state.endpointDrag.startY;

  if (Math.hypot(dx, dy) > 2) {
    state.endpointDrag.moved = true;
  }

  if (state.endpointDrag.endpoint === 'start') {
    target.x1 = state.endpointDrag.originX1 + dx;
    target.y1 = state.endpointDrag.originY1 + dy;
  } else {
    target.x2 = state.endpointDrag.originX2 + dx;
    target.y2 = state.endpointDrag.originY2 + dy;
  }

  const oppositeNodeId =
    state.endpointDrag.endpoint === 'start' ? target.to : target.from;
  const oppositeNode = findState(oppositeNodeId);
  const draggedPoint =
    state.endpointDrag.endpoint === 'start'
      ? { x: target.x1, y: target.y1 }
      : { x: target.x2, y: target.y2 };
  const isSelfLoopCandidate =
    oppositeNode &&
    getScreenDistance(
      oppositeNode.x,
      oppositeNode.y,
      draggedPoint.x,
      draggedPoint.y,
    ) <= endpointSnapDistancePx;

  if (state.endpointDrag.originWasSelfLoop || isSelfLoopCandidate) {
    // Near a self-loop, the quadratic bend solver becomes underdetermined and
    // can flip direction. Hold one stable loop direction until pointer-up.
    setStableSelfLoopControlPoint(
      target,
      oppositeNode,
      state.endpointDrag.originCx,
      state.endpointDrag.originCy,
    );
    syncTransitionEndpoints(target);
  } else {
    preserveTransitionBend(
      target,
      state.endpointDrag.bendAlong,
      state.endpointDrag.bendNormal,
    );
  }
  updateTransitionElement(target);
  updateTransitionHandles(target);
  updateEndpointSnapCandidate(target);
  scheduleBoardBoundaryRender();
}

function finishEndpointDrag() {
  if (!state.endpointDrag) return;

  const endpointMoved = state.endpointDrag.moved;
  const target = findTransition(state.endpointDrag.id);
  let snappedState = null;
  let duplicateState = null;
  let endpointConnected = false;

  if (target) {
    const endpointPoint =
      state.endpointDrag.endpoint === 'start'
        ? { x: target.x1, y: target.y1 }
        : { x: target.x2, y: target.y2 };
    const connectionKey = state.endpointDrag.endpoint === 'start' ? 'from' : 'to';
    const nearestState = findNearestState(
      endpointPoint.x,
      endpointPoint.y,
      endpointSnapDistancePx,
    );
    const isDuplicate =
      nearestState &&
      wouldCreateDuplicateTransition(state, target, connectionKey, nearestState.id);
    duplicateState = isDuplicate ? nearestState : null;
    snappedState = isDuplicate ? null : nearestState;

    if (snappedState) {
      if (state.endpointDrag.endpoint === 'start') {
        target.from = snappedState.id;
      } else {
        target.to = snappedState.id;
      }
      endpointConnected = true;

      if (target.from !== null && target.from === target.to) {
        const loopNode = findState(target.from);
        setStableSelfLoopControlPoint(
          target,
          loopNode,
          state.endpointDrag.originCx,
          state.endpointDrag.originCy,
        );
        syncTransitionEndpoints(target);
      } else {
        preserveTransitionBend(
          target,
          state.endpointDrag.bendAlong,
          state.endpointDrag.bendNormal,
        );
      }
    } else {
      restoreEndpointDragOrigin(target, state.endpointDrag);
    }
  }

  if (state.endpointDrag.moved) {
    state.suppressNextClick = true;
    setHelp(
      snappedState
        ? `${state.endpointDrag.id} endpoint connected to ${snappedState.id}.`
        : duplicateState
          ? `${state.endpointDrag.id} already has a transition for that directed node pair.`
          : `${state.endpointDrag.id} endpoint was not connected and has been restored.`,
      snappedState ? 'info' : 'warning',
    );
  }

  clearEndpointSnapCandidateHighlight();
  state.endpointDrag = null;
  if (endpointConnected) ensureReciprocalTransitionSeparation();
  if (endpointMoved && endpointConnected) recordEditorHistory();
  renderEdges();
  if (endpointMoved && endpointConnected) renderDfaDefinition();
  scheduleBoardBoundaryRender();
}

function restoreEndpointDragOrigin(transition, drag) {
  if (drag.endpoint === 'start') {
    transition.from = drag.originConnection;
  } else {
    transition.to = drag.originConnection;
  }
  transition.x1 = drag.originX1;
  transition.y1 = drag.originY1;
  transition.cx = drag.originCx;
  transition.cy = drag.originCy;
  transition.x2 = drag.originX2;
  transition.y2 = drag.originY2;
}

function updateEndpointSnapCandidate(transition) {
  const endpointPoint =
    state.endpointDrag.endpoint === 'start'
      ? { x: transition.x1, y: transition.y1 }
      : { x: transition.x2, y: transition.y2 };
  const candidate = findNearestState(
    endpointPoint.x,
    endpointPoint.y,
    endpointSnapDistancePx,
  );
  const isDuplicate =
    candidate &&
    wouldCreateDuplicateTransition(
      state,
      transition,
      state.endpointDrag.endpoint === 'start' ? 'from' : 'to',
      candidate.id,
    );

  state.endpointDrag.snapCandidateId = candidate?.id ?? null;
  state.endpointDrag.snapCandidateInvalid = Boolean(isDuplicate);
  clearEndpointSnapCandidateHighlight();
  if (!candidate) return;

  nodeLayer
    .querySelector(`[data-id="${candidate.id}"]`)
    ?.classList.add(isDuplicate ? 'is-snap-invalid' : 'is-snap-candidate');
}

function clearEndpointSnapCandidateHighlight() {
  nodeLayer
    .querySelectorAll('.is-snap-candidate, .is-snap-invalid')
    .forEach((element) => element.classList.remove('is-snap-candidate', 'is-snap-invalid'));
}

function renderNodes() {
  nodeLayer.innerHTML = '';

  state.states.forEach((automataState) => {
    if (automataState.isStart) {
      nodeLayer.appendChild(createStartArrowElement(automataState));
    }

    const node = createSvgElement('g', {
      class: getNodeClass(automataState),
      transform: `translate(${automataState.x} ${automataState.y})`,
      'data-id': automataState.id,
    });

    node.appendChild(createSvgElement('circle', { r: 48 }));
    if (automataState.isAccept) {
      node.appendChild(createSvgElement('circle', { r: 39 }));
    }

    const label = createSvgElement('text', { y: 1 });
    renderMathLabel(label, automataState.label);
    node.appendChild(label);

    node.addEventListener('pointerdown', (event) => {
      startNodeDrag(event, automataState.id);
    });

    node.addEventListener('click', (event) => {
      event.stopPropagation();
      if (state.suppressNextClick) {
        state.suppressNextClick = false;
        return;
      }
      setHelp(`${automataState.id} selected. Right-click to edit properties.`);
    });

    node.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openContextMenu(event, 'state', automataState.id);
    });

    nodeLayer.appendChild(node);
  });
}

function startNodeDrag(event, id) {
  if (isEditorLocked()) return;
  if (event.button !== 0) return;
  clearValidationHighlights();
  if (event.target.closest?.('.start-arrow-group')) return;

  const target = findState(id);
  if (!target) return;

  const point = getSvgPoint(event);
  const transitionGeometry = captureConnectedTransitionGeometry(target);
  state.nodeDrag = {
    id,
    startX: point.x,
    startY: point.y,
    originX: target.x,
    originY: target.y,
    transitionGeometry,
    snapCandidate: null,
    moved: false,
  };

  closeContextMenu();
  event.preventDefault();
  event.stopPropagation();
}

function updateNodeDrag(event) {
  if (!state.nodeDrag) return;

  const target = findState(state.nodeDrag.id);
  if (!target) return;

  const point = getSvgPoint(event);
  const dx = point.x - state.nodeDrag.startX;
  const dy = point.y - state.nodeDrag.startY;

  if (Math.hypot(dx, dy) > 2) {
    state.nodeDrag.moved = true;
  }

  target.x = state.nodeDrag.originX + dx;
  target.y = state.nodeDrag.originY + dy;
  updateNodeElement(target);
  updateStartArrowElement(target);
  updateConnectedTransitions(
    target.id,
    target,
    state.nodeDrag.transitionGeometry,
  );
  updateNodeSnapCandidate(target);
  scheduleBoardBoundaryRender();
}

function finishNodeDrag() {
  if (!state.nodeDrag) return;

  const nodeWasMoved = state.nodeDrag.moved;
  if (nodeWasMoved) {
    state.suppressNextClick = true;
    const candidate = state.nodeDrag.snapCandidate;
    const transition = candidate ? findTransition(candidate.transitionId) : null;

    if (transition && !candidate.invalid && transition[candidate.endpoint] === null) {
      const bend = getTransitionBend(transition);
      transition[candidate.endpoint] = state.nodeDrag.id;
      preserveTransitionBend(transition, bend.along, bend.normal);
      setHelp(`${state.nodeDrag.id} connected to ${transition.id}.`);
    } else if (candidate?.invalid) {
      setHelp(`${candidate.transitionId} already has a transition for that directed node pair.`, 'warning');
    } else {
      setHelp(`${state.nodeDrag.id} moved.`);
    }
  }

  clearNodeSnapCandidateHighlight();
  state.nodeDrag = null;
  if (nodeWasMoved) recordEditorHistory();
  renderEdges();
  scheduleBoardBoundaryRender();
}

function updateNodeSnapCandidate(automataState) {
  const candidate = findNearestFreeEndpoint(
    automataState.x,
    automataState.y,
    endpointSnapDistancePx,
    automataState.id,
  );
  state.nodeDrag.snapCandidate = candidate;

  clearNodeSnapCandidateHighlight();
  if (!candidate) return;

  edgeLayer
    .querySelector(`[data-id="${candidate.transitionId}"]`)
    ?.classList.add(candidate.invalid ? 'is-snap-invalid' : 'is-snap-candidate');
}

function findNearestFreeEndpoint(x, y, maxScreenDistance, nodeId) {
  let nearest = null;
  let nearestDistance = maxScreenDistance;

  state.transitions.forEach((transition) => {
    [
      { endpoint: 'from', x: transition.x1, y: transition.y1 },
      { endpoint: 'to', x: transition.x2, y: transition.y2 },
    ].forEach((candidate) => {
      if (transition[candidate.endpoint] !== null) return;
      // Candidate ranking uses CSS pixels, so zooming the SVG never changes
      // the perceived snap radius.
      const distance = getScreenDistance(candidate.x, candidate.y, x, y);
      if (distance > nearestDistance) return;

      nearestDistance = distance;
      nearest = {
        transitionId: transition.id,
        endpoint: candidate.endpoint,
        invalid: wouldCreateDuplicateTransition(
          state,
          transition,
          candidate.endpoint,
          nodeId,
        ),
      };
    });
  });

  return nearest;
}

function clearNodeSnapCandidateHighlight() {
  edgeLayer
    .querySelectorAll('.is-snap-candidate, .is-snap-invalid')
    .forEach((element) => element.classList.remove('is-snap-candidate', 'is-snap-invalid'));
}

function startStartArrowDrag(event, id) {
  if (isEditorLocked()) return;
  if (event.button !== 0) return;
  clearValidationHighlights();

  const target = findState(id);
  if (!target?.isStart) return;

  state.startArrowDrag = {
    id,
    moved: false,
  };

  closeContextMenu();
  event.preventDefault();
  event.stopPropagation();
}

function updateStartArrowDrag(event) {
  if (!state.startArrowDrag) return;

  const target = findState(state.startArrowDrag.id);
  if (!target) return;

  const point = getSvgPoint(event);
  target.startAngle = Math.atan2(point.y - target.y, point.x - target.x);
  state.startArrowDrag.moved = true;
  updateStartArrowElement(target);
  scheduleBoardBoundaryRender();
}

function finishStartArrowDrag() {
  if (!state.startArrowDrag) return;

  const arrowWasMoved = state.startArrowDrag.moved;
  if (arrowWasMoved) {
    state.suppressNextClick = true;
    setHelp(`${state.startArrowDrag.id} start arrow moved.`);
  }

  state.startArrowDrag = null;
  if (arrowWasMoved) recordEditorHistory();
}

function startPanDrag(event) {
  if (
    event.button !== 0 ||
    state.nodeDrag ||
    state.transitionDrag ||
    state.controlPointDrag ||
    state.endpointDrag ||
    state.startArrowDrag
  ) {
    return;
  }
  if (!isPanTarget(event.target)) return;

  const rect = graphCanvas.getBoundingClientRect();
  state.panDrag = {
    startClientX: event.clientX,
    startClientY: event.clientY,
    viewportX: state.viewport.x,
    viewportY: state.viewport.y,
    viewportWidth: state.viewport.width,
    viewportHeight: state.viewport.height,
    rectWidth: rect.width,
    rectHeight: rect.height,
    moved: false,
  };

  closeContextMenu();
  event.preventDefault();
}

function updatePanDrag(event) {
  if (!state.panDrag) return;

  const dx =
    (event.clientX - state.panDrag.startClientX) *
    (state.panDrag.viewportWidth / state.panDrag.rectWidth);
  const dy =
    (event.clientY - state.panDrag.startClientY) *
    (state.panDrag.viewportHeight / state.panDrag.rectHeight);

  if (Math.hypot(dx, dy) > 2) {
    state.panDrag.moved = true;
  }

  state.viewport.x = state.panDrag.viewportX - dx;
  state.viewport.y = state.panDrag.viewportY - dy;
  scheduleViewportRender();
}

function finishPanDrag() {
  if (!state.panDrag) return;

  if (state.panDrag.moved) {
    state.suppressNextClick = true;
    setHelp('Board moved.');
  }

  state.panDrag = null;
}

function openContextMenu(event, type, id) {
  if (isEditorLocked()) return;
  const target = type === 'state' ? findState(id) : findTransition(id);
  if (!target) return;

  state.contextTarget = { type, id };
  document.querySelector('#context-title').textContent =
    type === 'state' ? 'State Properties' : 'Transition Properties';
  document.querySelector('#context-start').checked = Boolean(target.isStart);
  document.querySelector('#context-accept').checked = Boolean(target.isAccept);

  document.querySelectorAll('.node-only').forEach((element) => {
    element.hidden = type !== 'state';
  });
  document.querySelectorAll('.transition-only').forEach((element) => {
    element.hidden = type !== 'transition';
  });
  document.querySelector('.symbol-field').hidden =
    type === 'state' || state.selectedType === 'PDA' || state.selectedType === 'TM';
  document.querySelector('.pda-operation-field').hidden = type !== 'transition' || state.selectedType !== 'PDA';
  document.querySelector('.tm-operation-field').hidden =
    type !== 'transition' || state.selectedType !== 'TM';
  if (type === 'transition') {
    if (state.selectedType === 'PDA') {
      pdaOperationPanel.render(target.stackOperations);
    } else if (state.selectedType === 'TM') {
      tmOperationPanel.render(target.tapeOperations);
    } else renderTransitionSymbolOptions(target);
  }

  const straightenButton = document.querySelector('#context-straighten');
  straightenButton.disabled =
    type !== 'transition' ||
    (target.from !== null && target.from === target.to);

  contextMenu.hidden = false;
  state.contextMenuAnchor = { x: event.clientX, y: event.clientY };
  positionContextMenu(event.clientX, event.clientY);
  if (type === 'transition') {
    document.querySelector('#context-symbols input')?.focus();
  }
}

function renderTransitionSymbolOptions(transition) {
  const container = document.querySelector('#context-symbols');
  container.innerHTML = '';

  const availableSymbols = state.selectedType === 'ENFA'
    ? [...state.alphabet, epsilonSymbol]
    : state.alphabet;

  if (availableSymbols.length === 0) {
    const emptyMessage = document.createElement('span');
    emptyMessage.className = 'symbol-options-empty';
    emptyMessage.textContent = 'Add alphabet symbols first.';
    container.appendChild(emptyMessage);
    return;
  }

  availableSymbols.forEach((symbol) => {
    const option = document.createElement('label');
    option.className = [
      'symbol-option',
      isValidationHighlightsVisible() &&
      hasTransitionSymbolHighlight(validationHighlights, transition.id, symbol)
        ? 'is-validation-error'
        : '',
    ].filter(Boolean).join(' ');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = symbol;
    checkbox.checked = (transition.symbols ?? []).includes(symbol);

    const text = document.createElement('span');
    text.textContent = symbol;
    option.append(checkbox, text);
    container.appendChild(option);
  });
}

function renderTransitionSymbolLabel(label, transition) {
  label.textContent = '';
  const symbols = transition.symbols ?? [];
  symbols.forEach((symbol, index) => {
    if (index > 0) {
      const separator = createSvgElement('tspan', { class: 'edge-symbol-separator' });
      separator.textContent = ', ';
      label.appendChild(separator);
    }

    const symbolSpan = createSvgElement('tspan', {
      class: [
        'edge-symbol',
        isValidationHighlightsVisible() &&
        hasTransitionSymbolHighlight(validationHighlights, transition.id, symbol)
          ? 'is-validation-error'
          : '',
      ].filter(Boolean).join(' '),
      'data-symbol': symbol,
    });
    renderMathLabel(symbolSpan, symbol);
    label.appendChild(symbolSpan);
  });
}

function renderPdaOperationLabel(label, transition) {
  label.textContent = '';
  (transition.stackOperations ?? []).forEach((operation, operationIndex) => {
    if (operationIndex > 0) {
      const separator = createSvgElement('tspan', { class: 'pda-operation-separator' });
      separator.textContent = ', ';
      label.appendChild(separator);
    }

    const operationSpan = createSvgElement('tspan', {
      class: [
        'pda-operation',
        isOperationDeleteImpact(transition.id, operationIndex) ? 'is-delete-impact' : '',
        isValidationHighlightsVisible() &&
        isOperationValidationError(transition.id, operationIndex)
          ? 'is-validation-error'
          : '',
        isValidationHighlightsVisible() &&
        isOperationValidationWarning(transition.id, operationIndex)
          ? 'is-validation-warning'
          : '',
      ].filter(Boolean).join(' '),
      'data-operation-index': operationIndex,
    });
    operationSpan.textContent = formatPdaOperation(operation);
    label.appendChild(operationSpan);
  });
}

function renderTmOperationLabel(label, transition) {
  label.textContent = '';
  (transition.tapeOperations ?? []).forEach((operation, operationIndex) => {
    if (operationIndex > 0) {
      const separator = createSvgElement('tspan', {
        class: 'tm-operation-separator',
      });
      separator.textContent = ', ';
      label.appendChild(separator);
    }
    const operationSpan = createSvgElement('tspan', {
      class: [
        'tm-operation',
        isOperationDeleteImpact(transition.id, operationIndex)
          ? 'is-delete-impact'
          : '',
        isValidationHighlightsVisible() &&
        isOperationValidationError(transition.id, operationIndex)
          ? 'is-validation-error'
          : '',
      ].filter(Boolean).join(' '),
      'data-operation-index': operationIndex,
    });
    operationSpan.textContent = formatTmOperation(operation);
    label.appendChild(operationSpan);
  });
}

function positionContextMenu(anchorX, anchorY) {
  const viewportMargin = 8;
  const pointerGap = 6;
  const menuRect = contextMenu.getBoundingClientRect();
  let left = anchorX + pointerGap;
  let top = anchorY + pointerGap;

  // Flip around the pointer before clamping, which keeps the menu close to the
  // clicked element even at the right and bottom viewport edges.
  if (left + menuRect.width > window.innerWidth - viewportMargin) {
    left = anchorX - menuRect.width - pointerGap;
  }
  if (top + menuRect.height > window.innerHeight - viewportMargin) {
    top = anchorY - menuRect.height - pointerGap;
  }

  left = clamp(
    left,
    viewportMargin,
    Math.max(viewportMargin, window.innerWidth - menuRect.width - viewportMargin),
  );
  top = clamp(
    top,
    viewportMargin,
    Math.max(viewportMargin, window.innerHeight - menuRect.height - viewportMargin),
  );

  contextMenu.style.left = `${left}px`;
  contextMenu.style.top = `${top}px`;
}

function applyContextMenu() {
  if (!state.contextTarget) return;
  clearValidationHighlights();

  const { type, id } = state.contextTarget;

  if (type === 'state') {
    const target = findState(id);
    target.isAccept = document.querySelector('#context-accept').checked;

    if (document.querySelector('#context-start').checked) {
      state.states.forEach((automataState) => {
        automataState.isStart = automataState.id === id;
        if (automataState.isStart && !Number.isFinite(automataState.startAngle)) {
          automataState.startAngle = Math.PI;
        }
      });
    } else {
      target.isStart = false;
    }
  }

  if (type === 'transition') {
    const target = findTransition(id);
    if (state.selectedType === 'PDA') {
      const previousOperations = JSON.stringify(target.stackOperations ?? []);
      target.stackOperations = pdaOperationPanel.readOperations();
      if (JSON.stringify(target.stackOperations ?? []) !== previousOperations) {
        setHelp(
          `${target.id} stack operations updated: ${formatPdaOperations(target.stackOperations) || '(none)'}.`,
          'success',
        );
      }
    } else if (state.selectedType === 'TM') {
      const previousOperations = JSON.stringify(target.tapeOperations ?? []);
      target.tapeOperations = tmOperationPanel.readOperations();
      if (JSON.stringify(target.tapeOperations) !== previousOperations) {
        setHelp(
          `${target.id} tape operations updated: ${formatTmOperations(target.tapeOperations) || '(none)'}.`,
          'success',
        );
      }
    } else {
      const previousSymbols = JSON.stringify(target.symbols ?? []);
      target.symbols = [
        ...document.querySelectorAll('#context-symbols input:checked'),
      ].map((checkbox) => checkbox.value);
      if (JSON.stringify(target.symbols ?? []) !== previousSymbols) {
        setHelp(
          `${target.id} transition symbols updated: ${formatSymbols(target.symbols) || '(none)'}.`,
          'success',
        );
      }
    }
  }

  recordEditorHistory();
  render();
}

function straightenContextTransition() {
  if (state.contextTarget?.type !== 'transition') return;
  clearValidationHighlights();

  const target = findTransition(state.contextTarget.id);
  if (!target || (target.from !== null && target.from === target.to)) return;

  preserveTransitionBend(target, 0, 0);
  ensureReciprocalTransitionSeparation();
  closeContextMenu();
  recordEditorHistory();
  renderEdges();
  scheduleBoardBoundaryRender();
  setHelp(`${target.id} straightened.`, 'success');
}

async function deleteContextTarget() {
  if (!state.contextTarget) return;
  const { type, id } = state.contextTarget;
  let message = '';

  if (type === 'state') {
    const removedTransitions = state.transitions
      .filter((transition) => transition.from === id || transition.to === id);
    if (removedTransitions.length > 0) {
      closeContextMenu();
      const confirmed = await confirmRemovalWithHighlights({
        title: `Delete ${formatStateReference(state, id)}?`,
        message: 'The highlighted connected transitions will also be deleted.',
        items: [
          {
            target: formatStateReference(state, id),
            detail: 'Delete state',
          },
          ...removedTransitions.map((transition) => ({
            target: formatTransitionReference(state, transition.id),
            detail: 'Delete connected transition',
          })),
        ],
        stateIds: [id],
        transitionIds: removedTransitions.map(({ id: transitionId }) => transitionId),
      });
      if (!confirmed) return;
    }

    clearValidationHighlights();
    state.states = state.states.filter((automataState) => automataState.id !== id);
    state.transitions = state.transitions.filter(
      (transition) => transition.from !== id && transition.to !== id,
    );
    message = removedTransitions.length > 0
      ? `${id} deleted with ${removedTransitions.length} connected transition${removedTransitions.length === 1 ? '' : 's'}.`
      : `${id} deleted.`;
  }

  if (type === 'transition') {
    clearValidationHighlights();
    state.transitions = state.transitions.filter((transition) => transition.id !== id);
    message = `${id} deleted.`;
  }

  reindexGraphElements(state);
  closeContextMenu();
  recordEditorHistory();
  render();
  setHelp(message, type === 'state' ? 'warning' : 'success');
}

function closeContextMenu() {
  contextMenu.hidden = true;
  state.contextTarget = null;
  state.contextMenuAnchor = null;
}

function getSvgPoint(event) {
  const point = graphCanvas.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform(graphCanvas.getScreenCTM().inverse());
}

function zoomViewport(event) {
  event.preventDefault();

  const pointer = getSvgPoint(event);
  const zoomFactor = event.deltaY < 0 ? 0.9 : 1.1;
  const nextWidth = clamp(state.viewport.width * zoomFactor, 240, 3600);
  const nextHeight = clamp(state.viewport.height * zoomFactor, 150, 2240);
  const widthRatio = (pointer.x - state.viewport.x) / state.viewport.width;
  const heightRatio = (pointer.y - state.viewport.y) / state.viewport.height;

  state.viewport.x = pointer.x - nextWidth * widthRatio;
  state.viewport.y = pointer.y - nextHeight * heightRatio;
  state.viewport.width = nextWidth;
  state.viewport.height = nextHeight;
  closeContextMenu();
  scheduleViewportRender();
}

function fitViewportToBoard(announce = true) {
  const bounds = getBoardBounds(120);
  const canvasRect = graphCanvas.getBoundingClientRect();
  const canvasAspect = canvasRect.width > 0 && canvasRect.height > 0
    ? canvasRect.width / canvasRect.height
    : bounds.width / bounds.height;
  let width = Math.max(bounds.width, 360);
  let height = Math.max(bounds.height, 240);
  const contentCenterX = bounds.x + bounds.width / 2;
  const contentCenterY = bounds.y + bounds.height / 2;
  if (width / height < canvasAspect) {
    width = height * canvasAspect;
  } else {
    height = width / canvasAspect;
  }
  state.viewport = {
    x: contentCenterX - width / 2,
    y: contentCenterY - height / 2,
    width,
    height,
  };
  render();
  if (announce) setHelp('Board fitted to elements.');
}

function updateSvgViewBox() {
  const { x, y, width, height } = state.viewport;
  graphCanvas.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
}

function updateNodeElement(automataState) {
  const node = nodeLayer.querySelector(`[data-id="${automataState.id}"]`);
  if (!node) return;

  node.setAttribute('transform', `translate(${automataState.x} ${automataState.y})`);
}

function updateStartArrowElement(automataState) {
  const startArrowGroup = nodeLayer.querySelector(`[data-start-for="${automataState.id}"]`);
  if (!startArrowGroup) return;

  updateStartArrowGeometry(startArrowGroup, automataState);
}

function updateTransitionElement(transition) {
  const edgeGroup = edgeLayer.querySelector(`[data-id="${transition.id}"]`);
  if (!edgeGroup) return;

  syncTransitionEndpoints(transition);
  const geometry = getTransitionGeometry(transition);
  if (!geometry) return;

  edgeGroup.querySelector('.edge-hit')?.setAttribute('d', geometry.path);
  edgeGroup.querySelector('.edge')?.setAttribute('d', geometry.path);

  const label = edgeGroup.querySelector('.edge-label');
  if (label) {
    label.setAttribute('x', geometry.labelX);
    label.setAttribute('y', geometry.labelY);
  }
}

function updateTransitionHandles(transition) {
  const handleGroup = edgeLayer.querySelector(`[data-handles-for="${transition.id}"]`);
  if (!handleGroup) return;

  syncTransitionEndpoints(transition);
  handleGroup.querySelector('.control-guide')?.setAttribute(
    'd',
    `M ${transition.x1} ${transition.y1} L ${transition.cx} ${transition.cy} L ${transition.x2} ${transition.y2}`,
  );

  const startHandle = handleGroup.querySelector('[data-endpoint="start"]');
  if (startHandle) {
    startHandle.setAttribute('cx', transition.x1);
    startHandle.setAttribute('cy', transition.y1);
  }

  const endHandle = handleGroup.querySelector('[data-endpoint="end"]');
  if (endHandle) {
    endHandle.setAttribute('cx', transition.x2);
    endHandle.setAttribute('cy', transition.y2);
  }

  const startHandleHit = handleGroup.querySelector('[data-endpoint-hit="start"]');
  if (startHandleHit) {
    startHandleHit.setAttribute('cx', transition.x1);
    startHandleHit.setAttribute('cy', transition.y1);
  }

  const endHandleHit = handleGroup.querySelector('[data-endpoint-hit="end"]');
  if (endHandleHit) {
    endHandleHit.setAttribute('cx', transition.x2);
    endHandleHit.setAttribute('cy', transition.y2);
  }

  const handle = handleGroup.querySelector('.control-handle');
  if (handle) {
    handle.setAttribute('cx', transition.cx);
    handle.setAttribute('cy', transition.cy);
  }

  const handleHit = handleGroup.querySelector('.control-handle-hit');
  if (handleHit) {
    handleHit.setAttribute('cx', transition.cx);
    handleHit.setAttribute('cy', transition.cy);
  }
}

function getBoardBounds(padding = 80) {
  const boxes = [];

  state.states.forEach((automataState) => {
    if (automataState.isStart) {
      const geometry = getStartArrowGeometry(automataState);
      boxes.push({
        minX: Math.min(geometry.x1, geometry.x2, geometry.labelX) - 35,
        minY: Math.min(geometry.y1, geometry.y2, geometry.labelY) - 20,
        maxX: Math.max(geometry.x1, geometry.x2, geometry.labelX) + 35,
        maxY: Math.max(geometry.y1, geometry.y2, geometry.labelY) + 20,
      });
    }

    boxes.push({
      minX: automataState.x - 110,
      minY: automataState.y - 55,
      maxX: automataState.x + 55,
      maxY: automataState.y + 55,
    });
  });

  state.transitions.forEach((transition) => {
    if (Number.isFinite(transition.x1) && Number.isFinite(transition.y1)) {
      const geometry = getTransitionGeometry(transition);
      if (!geometry) return;

      boxes.push({
        minX: Math.min(transition.x1, transition.cx, transition.x2, geometry.labelX) - 35,
        minY: Math.min(transition.y1, transition.cy, transition.y2, geometry.labelY) - 20,
        maxX: Math.max(transition.x1, transition.cx, transition.x2, geometry.labelX) + 35,
        maxY: Math.max(transition.y1, transition.cy, transition.y2, geometry.labelY) + 20,
      });
    }
  });

  if (boxes.length === 0) {
    return { x: 0, y: 0, width: 900, height: 560 };
  }

  const minX = Math.min(...boxes.map((box) => box.minX)) - padding;
  const minY = Math.min(...boxes.map((box) => box.minY)) - padding;
  const maxX = Math.max(...boxes.map((box) => box.maxX)) + padding;
  const maxY = Math.max(...boxes.map((box) => box.maxY)) + padding;

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function isPanTarget(target) {
  return (
    target === graphCanvas ||
    target.classList?.contains('board-boundary')
  );
}

function getTransitionGeometry(transition) {
  syncTransitionEndpoints(transition);

  if (Number.isFinite(transition.x1) && Number.isFinite(transition.y1)) {
    ensureTransitionControlPoint(transition);

    const from = findState(transition.from);
    const to = findState(transition.to);
    if (from && to && from.id === to.id) {
      const loop = getSelfLoopGeometry(transition, from);
      const label = offsetPointAwayFrom(loop.label, from, 18);
      return {
        path: `M ${transition.x1} ${transition.y1} C ${loop.control1.x} ${loop.control1.y} ${loop.control2.x} ${loop.control2.y} ${transition.x2} ${transition.y2}`,
        labelX: label.x,
        labelY: label.y,
      };
    }

    const label = getQuadraticTransitionLabelPoint(transition, 24);
    return {
      path: `M ${transition.x1} ${transition.y1} Q ${transition.cx} ${transition.cy} ${transition.x2} ${transition.y2}`,
      labelX: label.x,
      labelY: label.y,
    };
  }

  return null;
}

function getQuadraticTransitionLabelPoint(transition, gap) {
  const curveMidpoint = {
    x: getQuadraticPoint(transition.x1, transition.cx, transition.x2, 0.5),
    y: getQuadraticPoint(transition.y1, transition.cy, transition.y2, 0.5),
  };
  const chordMidpoint = {
    x: (transition.x1 + transition.x2) / 2,
    y: (transition.y1 + transition.y2) / 2,
  };
  const outward = normalizeVector(
    curveMidpoint.x - chordMidpoint.x,
    curveMidpoint.y - chordMidpoint.y,
    0,
    -1,
  );

  return {
    x: curveMidpoint.x + outward.x * gap,
    y: curveMidpoint.y + outward.y * gap,
  };
}

function offsetPointAwayFrom(point, origin, gap) {
  const outward = normalizeVector(point.x - origin.x, point.y - origin.y, 0, -1);
  return {
    x: point.x + outward.x * gap,
    y: point.y + outward.y * gap,
  };
}

function normalizeVector(x, y, fallbackX, fallbackY) {
  const length = Math.hypot(x, y);
  if (length < 0.001) return { x: fallbackX, y: fallbackY };
  return { x: x / length, y: y / length };
}

function ensureTransitionControlPoint(transition) {
  if (Number.isFinite(transition.cx) && Number.isFinite(transition.cy)) return;

  transition.cx = (transition.x1 + transition.x2) / 2;
  transition.cy = (transition.y1 + transition.y2) / 2;
}

function getTransitionBend(transition) {
  const chordX = transition.x2 - transition.x1;
  const chordY = transition.y2 - transition.y1;
  const chordLength = Math.hypot(chordX, chordY) || 1;
  const tangentX = chordX / chordLength;
  const tangentY = chordY / chordLength;
  const offsetX = transition.cx - (transition.x1 + transition.x2) / 2;
  const offsetY = transition.cy - (transition.y1 + transition.y2) / 2;

  return {
    along: offsetX * tangentX + offsetY * tangentY,
    normal: offsetX * -tangentY + offsetY * tangentX,
  };
}

function preserveTransitionBend(transition, bendAlong, bendNormal) {
  const isSelfLoop =
    transition.from !== null && transition.from === transition.to;
  if (isSelfLoop) {
    syncTransitionEndpoints(transition);
    return;
  }

  // A connected endpoint depends on the control point direction. Repeating the
  // update a few times settles both values while retaining the original bend.
  for (let index = 0; index < 6; index += 1) {
    syncTransitionEndpoints(transition);
    const chordX = transition.x2 - transition.x1;
    const chordY = transition.y2 - transition.y1;
    const chordLength = Math.hypot(chordX, chordY) || 1;
    const tangentX = chordX / chordLength;
    const tangentY = chordY / chordLength;
    transition.cx =
      (transition.x1 + transition.x2) / 2 +
      tangentX * bendAlong -
      tangentY * bendNormal;
    transition.cy =
      (transition.y1 + transition.y2) / 2 +
      tangentY * bendAlong +
      tangentX * bendNormal;
  }
}

function ensureReciprocalTransitionSeparation() {
  const handledPairs = new Set();

  state.transitions.forEach((transition) => {
    if (!transition.from || !transition.to || transition.from === transition.to) return;

    const pairIds = [transition.from, transition.to].sort();
    const pairKey = pairIds.join('\u0000');
    if (handledPairs.has(pairKey)) return;
    handledPairs.add(pairKey);

    const forward = state.transitions.find(
      (candidate) => candidate.from === pairIds[0] && candidate.to === pairIds[1],
    );
    const reverse = state.transitions.find(
      (candidate) => candidate.from === pairIds[1] && candidate.to === pairIds[0],
    );
    if (!forward || !reverse) return;

    separateReciprocalPair(forward, reverse, pairIds[0], pairIds[1]);
  });
}

function separateReciprocalPair(forward, reverse, fromId, toId) {
  const fromState = findState(fromId);
  const toState = findState(toId);
  if (!fromState || !toState) return;

  const axisX = toState.x - fromState.x;
  const axisY = toState.y - fromState.y;
  const axisLength = Math.hypot(axisX, axisY) || 1;
  const normalX = -axisY / axisLength;
  const normalY = axisX / axisLength;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    syncTransitionEndpoints(forward);
    syncTransitionEndpoints(reverse);
    ensureTransitionControlPoint(forward);
    ensureTransitionControlPoint(reverse);

    const forwardMidpoint = getQuadraticTransitionMidpoint(forward);
    const reverseMidpoint = getQuadraticTransitionMidpoint(reverse);
    const midpointSeparation = Math.abs(
      (forwardMidpoint.x - reverseMidpoint.x) * normalX +
      (forwardMidpoint.y - reverseMidpoint.y) * normalY,
    );
    if (midpointSeparation >= reciprocalTransitionMinSeparation) return;

    const forwardBend = getTransitionBend(forward);
    const reverseBend = getTransitionBend(reverse);
    // Reverse edges use the opposite local normal. Convert both bends to one
    // canonical node-pair axis before expanding their distance.
    const forwardPhysicalNormal = forwardBend.normal;
    const reversePhysicalNormal = -reverseBend.normal;
    const center = (forwardPhysicalNormal + reversePhysicalNormal) / 2;
    const currentDifference = forwardPhysicalNormal - reversePhysicalNormal;
    const direction = Math.abs(currentDifference) < 0.5
      ? 1
      : Math.sign(currentDifference);
    const requiredDifference =
      Math.abs(currentDifference) +
      2 * (reciprocalTransitionMinSeparation - midpointSeparation);
    const nextForwardPhysical = center + direction * requiredDifference / 2;
    const nextReversePhysical = center - direction * requiredDifference / 2;

    preserveTransitionBend(forward, forwardBend.along, nextForwardPhysical);
    preserveTransitionBend(reverse, reverseBend.along, -nextReversePhysical);
  }
}

function getQuadraticTransitionMidpoint(transition) {
  return {
    x: getQuadraticPoint(transition.x1, transition.cx, transition.x2, 0.5),
    y: getQuadraticPoint(transition.y1, transition.cy, transition.y2, 0.5),
  };
}

function syncTransitionEndpoints(transition) {
  const from = findState(transition.from);
  const to = findState(transition.to);

  if (from && to && from.id === to.id) {
    ensureTransitionControlPoint(transition);
    const loop = getSelfLoopGeometry(transition, from);
    transition.x1 = loop.start.x;
    transition.y1 = loop.start.y;
    transition.x2 = loop.end.x;
    transition.y2 = loop.end.y;
    return;
  }

  // A quadratic Bezier leaves an endpoint toward its control point. Anchoring
  // on that same radial direction makes the curve perpendicular to the circle.
  if (from) {
    const anchor = getNodeAnchorPoint(from, {
      x: transition.cx,
      y: transition.cy,
    });
    transition.x1 = anchor.x;
    transition.y1 = anchor.y;
  }

  if (to) {
    const anchor = getNodeAnchorPoint(to, {
      x: transition.cx,
      y: transition.cy,
    });
    transition.x2 = anchor.x;
    transition.y2 = anchor.y;
  }
}

function getSelfLoopGeometry(transition, automataState) {
  const dx = transition.cx - automataState.x;
  const dy = transition.cy - automataState.y;
  const distance = Math.hypot(dx, dy) || 1;
  const direction = { x: dx / distance, y: dy / distance };
  const spread = Math.PI / 4;
  const startDirection = rotateVector(direction, -spread);
  const endDirection = rotateVector(direction, spread);
  const radius = nodeRadius + edgeNodeGap;
  const handleLength = Math.max(70, distance * 0.9);
  const start = {
    x: automataState.x + startDirection.x * radius,
    y: automataState.y + startDirection.y * radius,
  };
  const end = {
    x: automataState.x + endDirection.x * radius,
    y: automataState.y + endDirection.y * radius,
  };
  const control1 = {
    x: start.x + startDirection.x * handleLength,
    y: start.y + startDirection.y * handleLength,
  };
  const control2 = {
    x: end.x + endDirection.x * handleLength,
    y: end.y + endDirection.y * handleLength,
  };

  return {
    start,
    end,
    control1,
    control2,
    label: getCubicPoint(start, control1, control2, end, 0.5),
  };
}

function setStableSelfLoopControlPoint(transition, automataState, referenceX, referenceY) {
  if (!automataState) return;

  let dx = referenceX - automataState.x;
  let dy = referenceY - automataState.y;
  let distance = Math.hypot(dx, dy);

  // A straight edge may place its control point at the node centre. Use a
  // deterministic upward direction instead of allowing a zero vector to flip.
  if (distance < 1) {
    dx = 0;
    dy = -1;
    distance = 1;
  }

  const loopDistance = Math.max(118, distance);
  transition.cx = automataState.x + (dx / distance) * loopDistance;
  transition.cy = automataState.y + (dy / distance) * loopDistance;
}

function findNearestState(x, y, maxScreenDistance, predicate = () => true) {
  let nearest = null;
  let nearestDistance = maxScreenDistance;

  state.states.forEach((automataState) => {
    if (!predicate(automataState)) return;

    const distance = getScreenDistance(automataState.x, automataState.y, x, y);
    if (distance <= nearestDistance) {
      nearest = automataState;
      nearestDistance = distance;
    }
  });

  return nearest;
}

function getScreenDistance(x1, y1, x2, y2) {
  const matrix = graphCanvas.getScreenCTM();
  if (!matrix) return Math.hypot(x2 - x1, y2 - y1);

  const dx = x2 - x1;
  const dy = y2 - y1;
  const screenDx = matrix.a * dx + matrix.c * dy;
  const screenDy = matrix.b * dx + matrix.d * dy;
  return Math.hypot(screenDx, screenDy);
}

function captureConnectedTransitionGeometry(automataState) {
  return state.transitions
    .filter(
      (transition) =>
        transition.from === automataState.id || transition.to === automataState.id,
    )
    .map((transition) => {
      syncTransitionEndpoints(transition);
      ensureTransitionControlPoint(transition);
      const isSelfLoop =
        transition.from === automataState.id && transition.to === automataState.id;

      if (isSelfLoop) {
        return {
          id: transition.id,
          isSelfLoop: true,
          controlOffsetX: transition.cx - automataState.x,
          controlOffsetY: transition.cy - automataState.y,
        };
      }

      return {
        id: transition.id,
        isSelfLoop: false,
        bend: getTransitionBend(transition),
      };
    });
}

function updateConnectedTransitions(stateId, automataState, transitionGeometry) {
  state.transitions.forEach((transition) => {
    if (transition.from !== stateId && transition.to !== stateId) return;

    const geometry = transitionGeometry.find((item) => item.id === transition.id);
    if (geometry?.isSelfLoop) {
      transition.cx = automataState.x + geometry.controlOffsetX;
      transition.cy = automataState.y + geometry.controlOffsetY;
      syncTransitionEndpoints(transition);
    } else if (geometry?.bend) {
      preserveTransitionBend(
        transition,
        geometry.bend.along,
        geometry.bend.normal,
      );
    } else {
      syncTransitionEndpoints(transition);
    }

    updateTransitionElement(transition);
    updateTransitionHandles(transition);
  });
}

function createStartArrowElement(automataState) {
  const group = createSvgElement('g', {
    class: 'start-arrow-group',
    'data-start-for': automataState.id,
  });
  group.appendChild(createSvgElement('path', { class: 'start-arrow' }));
  group.appendChild(createSvgElement('path', { class: 'start-arrow-hit' }));
  group.appendChild(createSvgElement('path', { class: 'start-label-hit' }));

  const label = createSvgElement('text', { class: 'start-label' });
  label.textContent = state.selectedType === 'PDA' ? `start [${state.initialStackSymbol || ''}]` : 'start';
  group.appendChild(label);

  updateStartArrowGeometry(group, automataState);

  group.addEventListener('pointerdown', (event) => {
    startStartArrowDrag(event, automataState.id);
  });

  return group;
}

function updateStartArrowGeometry(group, automataState) {
  const geometry = getStartArrowGeometry(automataState);
  group.querySelector('.start-arrow')?.setAttribute(
    'd',
    `M ${geometry.x1} ${geometry.y1} L ${geometry.x2} ${geometry.y2}`,
  );
  group.querySelector('.start-arrow-hit')?.setAttribute(
    'd',
    `M ${geometry.x1} ${geometry.y1} L ${geometry.x2} ${geometry.y2}`,
  );
  group.querySelector('.start-label-hit')?.setAttribute(
    'd',
    `M ${geometry.labelX - 22} ${geometry.labelY} L ${geometry.labelX + 22} ${geometry.labelY}`,
  );

  const label = group.querySelector('.start-label');
  if (label) {
    label.setAttribute('x', geometry.labelX);
    label.setAttribute('y', geometry.labelY);
  }
}

function getNodeClass(automataState) {
  return [
    'state-node',
    automataState.isStart ? 'is-start' : '',
    automataState.isAccept ? 'is-accept' : '',
    deleteImpactHighlights.stateIds.has(automataState.id) ? 'is-delete-impact' : '',
    isValidationHighlightsVisible() && validationHighlights.stateIds.has(automataState.id) ? 'is-validation-error' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function getEdgeGroupClass(transition) {
  return [
    'edge-group',
    state.selectedTransitionId === transition.id ? 'is-selected' : '',
    deleteImpactHighlights.transitionIds.has(transition.id) ? 'is-delete-impact' : '',
    isValidationHighlightsVisible() && validationHighlights.transitionIds.has(transition.id) ? 'is-validation-error' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function findState(id) {
  return findStateById(state, id);
}

function findTransition(id) {
  return findTransitionById(state, id);
}

function setHelp(message, type = 'info') {
  activity.setMessage(message, type);
}

function scheduleViewportRender() {
  if (state.viewportRenderQueued) return;

  state.viewportRenderQueued = true;
  requestAnimationFrame(() => {
    state.viewportRenderQueued = false;
    updateSvgViewBox();
  });
}

function scheduleBoardBoundaryRender() {
  if (state.boardBoundaryQueued) return;

  state.boardBoundaryQueued = true;
  requestAnimationFrame(() => {
    state.boardBoundaryQueued = false;
    renderBoardBoundary();
  });
}

render();
renderInputProgress(Array.from(runnerInput.value), 0);
requestAnimationFrame(() => fitViewportToBoard(false));
