export function createTmOperationPanel({
  root,
  getEditorState,
  getTransitionId,
  onChange,
  highlights,
}) {
  const rowsContainer = root.querySelector('#context-tape-operations');
  const addButton = root.querySelector('#context-add-tape-operation');

  function render(operations = []) {
    rowsContainer.innerHTML = '';
    operations.forEach((operation, operationIndex) => {
      appendOperationRow(operation, operationIndex);
    });
    const transitionId = getTransitionId();
    addButton.classList.toggle(
      'is-validation-error',
      Boolean(
        transitionId &&
        highlights.isVisible() &&
        highlights.isTransitionFieldError(transitionId, 'tapeOperations')
      ),
    );
  }

  function addOperation() {
    if (!getTransitionId()) return;
    appendOperationRow(createDefaultOperation(getEditorState()));
    onChange();
  }

  function handleChange(event) {
    const row = event.target.closest('.tm-operation-row');
    if (!row) return;
    updatePreview(row);
    onChange();
  }

  function readOperations() {
    return [...rowsContainer.querySelectorAll('.tm-operation-row')]
      .map((row) => ({
        read: row.querySelector('.tm-operation-read').value,
        write: row.querySelector('.tm-operation-write').value,
        move: row.querySelector('.tm-operation-move').value,
      }))
      .filter(({ read, write, move }) => read && write && move);
  }

  function appendOperationRow(operation, operationIndex = null) {
    const transitionId = getTransitionId();
    const row = document.createElement('div');
    row.className = [
      'tm-operation-row',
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
    ].filter(Boolean).join(' ');
    if (operationIndex !== null) row.dataset.operationIndex = operationIndex;

    const header = document.createElement('div');
    header.className = 'tm-operation-card-header';
    const preview = document.createElement('strong');
    preview.className = 'tm-operation-preview';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'tm-operation-remove';
    remove.setAttribute('aria-label', 'Remove tape operation');
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      row.remove();
      onChange();
    });
    header.append(preview, remove);

    const read = createSelect(
      'tm-operation-read',
      'Tape symbol to read',
      getEditorState().tapeAlphabet ?? [],
      operation.read,
    );
    const write = createSelect(
      'tm-operation-write',
      'Tape symbol to write',
      getEditorState().tapeAlphabet ?? [],
      operation.write,
    );
    const move = createSelect(
      'tm-operation-move',
      'Head movement',
      ['L', 'R'],
      operation.move,
    );
    if (operationIndex !== null && transitionId) {
      [read, write, move].forEach((control) => {
        const field = control.className.replace('tm-operation-', '');
        control.classList.toggle(
          'is-validation-error',
          highlights.isVisible() &&
          highlights.isFieldError(transitionId, operationIndex, field),
        );
      });
    }

    const controls = document.createElement('div');
    controls.className = 'tm-operation-controls';
    controls.append(
      createOperationControl('Read', read),
      createOperationControl('Write', write),
      createOperationControl('Move', move),
    );
    row.append(header, controls);
    rowsContainer.appendChild(row);
    updatePreview(row);
    return row;
  }

  function updatePreview(row) {
    row.querySelector('.tm-operation-preview').textContent = formatTmOperation({
      read: row.querySelector('.tm-operation-read').value,
      write: row.querySelector('.tm-operation-write').value,
      move: row.querySelector('.tm-operation-move').value,
    });
  }

  addButton.addEventListener('click', addOperation);
  return { render, readOperations, handleChange, addOperation };
}

export function formatTmOperations(operations = []) {
  return operations.map(formatTmOperation).join(', ');
}

export function formatTmOperation({ read, write, move }) {
  return `[${read} → ${write}]${move}`;
}

function createDefaultOperation(editorState) {
  const symbol = editorState.tapeAlphabet?.[0] ?? '';
  return { read: symbol, write: symbol, move: 'R' };
}

function createSelect(className, ariaLabel, values, selectedValue) {
  const select = document.createElement('select');
  select.className = className;
  select.setAttribute('aria-label', ariaLabel);
  values.forEach((value) => {
    select.add(new Option(value, value, false, value === selectedValue));
  });
  return select;
}

function createOperationControl(labelText, control) {
  const label = document.createElement('div');
  label.className = 'tm-operation-control';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  label.append(caption, control);
  return label;
}
