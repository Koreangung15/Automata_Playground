import { pdaEpsilon } from './pda-validation.js';

export function createPdaOperationPanel({
  root,
  getEditorState,
  getTransitionId,
  onChange,
  highlights,
}) {
  const rowsContainer = root.querySelector('#context-stack-operations');
  const pushSymbolContainer = root.querySelector('#context-push-symbol-chips');
  const pushError = root.querySelector('#context-push-error');
  const addButton = root.querySelector('#context-add-stack-operation');
  let activePushInput = null;

  function render(operations = []) {
    rowsContainer.innerHTML = '';
    operations.forEach((operation, operationIndex) => {
      appendOperationRow(operation, operationIndex);
    });
    if (operations.length === 0) {
      const editorState = getEditorState();
      appendOperationRow({
        input: editorState.alphabet[0] ?? pdaEpsilon,
        pop: editorState.stackAlphabet[0] ?? '',
        push: '',
      });
    }
    renderPushSymbolChips();
    activatePushRow(rowsContainer.querySelector('.pda-operation-row'), false);
  }

  function addOperation() {
    if (!getTransitionId()) return;
    const editorState = getEditorState();
    const row = appendOperationRow({
      input: editorState.alphabet[0] ?? pdaEpsilon,
      pop: editorState.stackAlphabet[0] ?? '',
      push: '',
    });
    activatePushRow(row);
    onChange();
  }

  function handleChange(event) {
    const row = event.target.closest('.pda-operation-row');
    if (row) updateOperationCard(row);
  }

  function handleFocusIn(event) {
    if (event.target.matches('.pda-push-token-editor')) {
      activatePushRow(event.target.closest('.pda-operation-row'), false);
    }
  }

  function readOperations() {
    return [...rowsContainer.querySelectorAll('.pda-operation-row')]
      .map((row) => ({
        input: row.querySelector('.pda-operation-input').value,
        pop: row.querySelector('.pda-operation-pop').value,
        push: row.querySelector('.pda-operation-push').value.trim() === pdaEpsilon
          ? ''
          : row.querySelector('.pda-operation-push').value.trim(),
      }))
      .filter(({ input, pop }) => input && pop);
  }

  function renderPushSymbolChips() {
    pushSymbolContainer.innerHTML = '';
    [...(getEditorState().stackAlphabet ?? []), pdaEpsilon].forEach((symbol) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pda-push-symbol-chip';
      button.textContent = symbol;
      button.setAttribute(
        'aria-label',
        symbol === pdaEpsilon ? 'Clear Push' : `Insert ${symbol} into Push`,
      );
      button.addEventListener('click', () => insertPushSymbol(symbol));
      pushSymbolContainer.appendChild(button);
    });
  }

  function insertPushSymbol(symbol) {
    const input = activePushInput?.isConnected
      ? activePushInput
      : rowsContainer.querySelector('.pda-operation-push');
    if (!input) return;
    input.value = symbol === pdaEpsilon ? '' : input.value + symbol;
    showPushError('');
    activePushInput = input;
    const row = input.closest('.pda-operation-row');
    updateOperationCard(row);
    row.querySelector('.pda-push-token-editor').focus();
    onChange();
  }

  function appendOperationRow(operation, operationIndex = null) {
    const transitionId = getTransitionId();
    const row = document.createElement('div');
    row.className = [
      'pda-operation-row',
      operationIndex !== null &&
      transitionId &&
      highlights.isDeleteImpact(transitionId, operationIndex)
        ? 'is-delete-impact'
        : '',
      operationIndex !== null &&
      transitionId &&
      highlights.isVisible() &&
      highlights.isOperationError(transitionId, operationIndex)
        ? 'is-validation-error'
        : '',
      operationIndex !== null &&
      transitionId &&
      highlights.isVisible() &&
      highlights.isOperationWarning(transitionId, operationIndex)
        ? 'is-validation-warning'
        : '',
    ].filter(Boolean).join(' ');
    if (operationIndex !== null) row.dataset.operationIndex = operationIndex;
    row.addEventListener('pointerdown', (event) => {
      if (event.target.closest('.pda-operation-remove')) return;
      activatePushRow(row, false);
    });

    const header = document.createElement('div');
    header.className = 'pda-operation-card-header';
    const preview = document.createElement('strong');
    preview.className = 'pda-operation-preview';
    const input = createSelect(
      'pda-operation-input',
      'Input symbol',
      [...getEditorState().alphabet, pdaEpsilon],
      operation.input,
    );
    const pop = createSelect(
      'pda-operation-pop',
      'Stack symbol to pop',
      getEditorState().stackAlphabet ?? [],
      operation.pop,
    );
    const arrow = document.createElement('span');
    arrow.className = 'pda-operation-arrow';
    arrow.textContent = '→';
    const push = document.createElement('input');
    push.className = 'pda-operation-push';
    push.type = 'hidden';
    push.value = operation.push ?? '';
    const tokenEditor = document.createElement('div');
    tokenEditor.className = 'pda-push-token-editor';
    tokenEditor.tabIndex = 0;
    tokenEditor.setAttribute('role', 'group');
    tokenEditor.setAttribute('aria-label', 'Push symbols');
    tokenEditor.addEventListener(
      'keydown',
      (event) => handlePushTokenKeydown(event, row),
    );
    tokenEditor.addEventListener(
      'paste',
      (event) => handlePushTokenPaste(event, row),
    );

    if (operationIndex !== null && transitionId) {
      input.classList.toggle(
        'is-validation-error',
        highlights.isVisible() &&
        highlights.isFieldError(transitionId, operationIndex, 'input'),
      );
      pop.classList.toggle(
        'is-validation-error',
        highlights.isVisible() &&
        highlights.isFieldError(transitionId, operationIndex, 'pop'),
      );
      tokenEditor.classList.toggle(
        'is-validation-error',
        highlights.isVisible() &&
        highlights.isFieldError(transitionId, operationIndex, 'push'),
      );
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'pda-operation-remove';
    remove.setAttribute('aria-label', 'Remove stack operation');
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      const fallback = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      activatePushRow(fallback, false);
      onChange();
    });
    header.append(preview, remove);
    const controls = document.createElement('div');
    controls.className = 'pda-operation-controls';
    controls.append(
      createOperationControl('Input', input),
      createOperationControl('Pop', pop),
      arrow,
      createOperationControl('Push', tokenEditor),
    );
    row.append(header, controls, push);
    rowsContainer.appendChild(row);
    updateOperationCard(row);
    return row;
  }

  function activatePushRow(row, focusEditor = true) {
    rowsContainer.querySelectorAll('.pda-operation-row.is-push-active')
      .forEach((item) => item.classList.remove('is-push-active'));
    if (!row?.isConnected) {
      activePushInput = null;
      return;
    }
    row.classList.add('is-push-active');
    activePushInput = row.querySelector('.pda-operation-push');
    if (focusEditor) row.querySelector('.pda-push-token-editor')?.focus();
  }

  function updateOperationCard(row) {
    const pushInput = row.querySelector('.pda-operation-push');
    const editor = row.querySelector('.pda-push-token-editor');
    editor.innerHTML = '';
    [...pushInput.value].forEach((symbol, index) => {
      const token = document.createElement('button');
      token.type = 'button';
      token.className = 'pda-push-token';
      token.textContent = symbol;
      token.setAttribute('aria-label', `Remove push symbol ${symbol}`);
      token.addEventListener('click', () => {
        pushInput.value = [...pushInput.value]
          .filter((_, tokenIndex) => tokenIndex !== index)
          .join('');
        updateOperationCard(row);
        onChange();
      });
      editor.appendChild(token);
    });
    if (!pushInput.value) {
      const empty = document.createElement('span');
      empty.className = 'pda-push-token-empty';
      empty.textContent = pdaEpsilon;
      editor.appendChild(empty);
    }
    const input = row.querySelector('.pda-operation-input').value;
    const pop = row.querySelector('.pda-operation-pop').value;
    row.querySelector('.pda-operation-preview').textContent =
      formatPdaOperation({ input, pop, push: pushInput.value });
  }

  function handlePushTokenKeydown(event, row) {
    const input = row.querySelector('.pda-operation-push');
    if (event.key === 'Backspace') {
      event.preventDefault();
      input.value = input.value.slice(0, -1);
    } else if (event.key.length === 1) {
      event.preventDefault();
      if (!getEditorState().stackAlphabet.includes(event.key)) {
        showPushError('Push에는 등록된 스택 알파벳 기호만 입력할 수 있습니다.');
        return;
      }
      input.value += event.key;
    } else {
      return;
    }
    showPushError('');
    updateOperationCard(row);
    onChange();
  }

  function handlePushTokenPaste(event, row) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') ?? '';
    if ([...text].some(
      (symbol) => !getEditorState().stackAlphabet.includes(symbol),
    )) {
      showPushError('붙여넣기 내용에 등록되지 않은 스택 기호가 있습니다.');
      return;
    }
    row.querySelector('.pda-operation-push').value += text;
    showPushError('');
    updateOperationCard(row);
    onChange();
  }

  function showPushError(message) {
    pushError.textContent = message;
    pushError.hidden = !message;
  }

  addButton.addEventListener('click', addOperation);
  return { render, readOperations, handleChange, handleFocusIn, addOperation };
}

export function formatPdaOperations(operations = []) {
  return operations.map(formatPdaOperation).join(', ');
}

export function formatPdaOperation({ input, pop, push }) {
  return `${input} [${pop} → ${push || pdaEpsilon}]`;
}

function createSelect(className, ariaLabel, symbols, selectedSymbol) {
  const select = document.createElement('select');
  select.className = className;
  select.setAttribute('aria-label', ariaLabel);
  symbols.forEach((symbol) => {
    select.add(new Option(
      symbol,
      symbol,
      false,
      symbol === selectedSymbol,
    ));
  });
  return select;
}

function createOperationControl(labelText, control) {
  const label = document.createElement('div');
  label.className = 'pda-operation-control';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  label.append(caption, control);
  return label;
}
