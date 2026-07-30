import { epsilonSymbol } from './enfa-validation.js';

export function renderFormalDefinition({
  state,
  container,
  statusElement,
  typeElement,
  isMissingTransitionError = () => false,
}) {
  window.MathJax?.typesetClear?.([container]);
  container.innerHTML = '';
  typeElement.textContent = state.selectedType;

  if (!['DFA', 'NFA', 'ENFA', 'PDA', 'TM'].includes(state.selectedType)) {
    const message = document.createElement('p');
    message.textContent = `Formal definition for ${state.selectedType} is not implemented yet.`;
    container.appendChild(message);
    statusElement.classList.add('is-ready');
    return;
  }

  const context = {
    state,
    container,
    statusElement,
    findState: (id) => state.states.find((automataState) => automataState.id === id),
  };
  const tuple = document.createElement('div');
  tuple.className = 'dfa-tuple';
  if (state.selectedType === 'PDA') {
    renderPdaDefinition(context, tuple);
    return;
  }
  if (state.selectedType === 'TM') {
    renderTmDefinition(context, tuple);
    return;
  }

  const automatonName = state.selectedType === 'DFA'
    ? 'M'
    : state.selectedType === 'NFA' ? 'N' : 'E';
  tuple.textContent = `\\[ ${automatonName} = (Q, \\Sigma, \\delta, q_0, F) \\]`;

  const components = createDefinitionComponents([
    `Q = ${formatTexSet(state.states.map(({ label }) => formatStateTex(label)))}`,
    `\\Sigma = ${formatTexSet(state.alphabet.map(formatSymbolTex))}`,
    state.selectedType === 'DFA'
      ? '\\delta : Q \\times \\Sigma \\to Q'
      : state.selectedType === 'ENFA'
        ? '\\delta : Q \\times (\\Sigma \\cup \\{ \\varepsilon \\}) \\to \\mathcal{P}(Q)'
        : '\\delta : Q \\times \\Sigma \\to \\mathcal{P}(Q)',
    `q_0 = ${formatInitialStateTex(state.states.filter(({ isStart }) => isStart))}`,
    `F = ${formatTexSet(state.states.filter(({ isAccept }) => isAccept)
      .map(({ label }) => formatStateTex(label)))}`,
  ]);
  const table = createFiniteAutomatonTransitionTable(
    context,
    isMissingTransitionError,
  );
  container.append(tuple, components, table);
  scheduleMathTypesetting(container, statusElement);
}

function createDefinitionComponents(formulas) {
  const components = document.createElement('div');
  components.className = 'dfa-components';
  formulas.forEach((formula) => {
    const row = document.createElement('p');
    row.textContent = `\\( ${formula} \\)`;
    components.appendChild(row);
  });
  return components;
}

function createFiniteAutomatonTransitionTable(context, isMissingTransitionError) {
  const { state, findState } = context;
  const tableWrap = document.createElement('div');
  tableWrap.className = 'transition-table-wrap';
  const table = document.createElement('table');
  table.className = 'transition-table';
  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  const stateColumnHeader = document.createElement('th');
  stateColumnHeader.className = 'transition-state-column-header';
  stateColumnHeader.setAttribute('aria-label', 'State');
  stateColumnHeader.textContent = '\u00a0';
  headRow.appendChild(stateColumnHeader);
  const definitionSymbols = state.selectedType === 'ENFA'
    ? [...state.alphabet, epsilonSymbol]
    : state.alphabet;
  definitionSymbols.forEach((symbol) => {
    headRow.appendChild(createFormulaCell('th', `\\( ${formatSymbolTex(symbol)} \\)`));
  });
  head.appendChild(headRow);

  const body = document.createElement('tbody');
  state.states.forEach((automataState) => {
    const row = document.createElement('tr');
    row.appendChild(createTransitionTableStateCell(automataState));

    definitionSymbols.forEach((symbol) => {
      const destinations = state.transitions
        .filter((transition) =>
          transition.from === automataState.id &&
          transition.to &&
          (transition.symbols ?? []).includes(symbol))
        .map((transition) => findState(transition.to))
        .filter(Boolean)
        .sort(compareStatesByLabel);
      const formula = destinations.length === 0
        ? '\\varnothing'
        : state.selectedType !== 'DFA'
          ? formatTexSet(destinations.map(({ label }) => formatStateTex(label)))
          : destinations.map(({ label }) => formatStateTex(label)).join(', ');
      const cell = createFormulaCell('td', `\\( ${formula} \\)`);
      if (state.selectedType === 'DFA' && destinations.length === 0) {
        cell.classList.add('is-missing');
        if (isMissingTransitionError(automataState.id, symbol)) {
          cell.classList.add('is-validation-error');
        }
      }
      if (state.selectedType === 'DFA' && destinations.length > 1) {
        cell.classList.add('is-nondeterministic');
      }
      row.appendChild(cell);
    });
    body.appendChild(row);
  });

  table.append(head, body);
  tableWrap.appendChild(table);
  return tableWrap;
}

function renderPdaDefinition(context, tuple) {
  const { state, container, statusElement, findState } = context;
  tuple.textContent = '\\[ P = (Q, \\Sigma, \\Gamma, \\delta, q_0, Z_0, F) \\]';
  const components = createDefinitionComponents([
    `Q = ${formatTexSet(state.states.map(({ label }) => formatStateTex(label)))}`,
    `\\Sigma = ${formatTexSet(state.alphabet.map(formatSymbolTex))}`,
    `\\Gamma = ${formatTexSet((state.stackAlphabet ?? []).map(formatSymbolTex))}`,
    '\\delta : Q \\times (\\Sigma \\cup \\{ \\varepsilon \\}) \\times \\Gamma \\to \\mathcal{P}(Q \\times \\Gamma^{*})',
    `q_0 = ${formatInitialStateTex(state.states.filter(({ isStart }) => isStart))}`,
    `Z_0 = ${state.initialStackSymbol ? formatSymbolTex(state.initialStackSymbol) : '\\varnothing'}`,
    `F = ${formatTexSet(state.states.filter(({ isAccept }) => isAccept)
      .map(({ label }) => formatStateTex(label)))}`,
  ]);

  const relations = new Map();
  state.transitions.forEach((transition) => {
    const from = findState(transition.from);
    const to = findState(transition.to);
    if (!from || !to) return;
    (transition.stackOperations ?? []).forEach(({ input, pop, push }) => {
      const key = JSON.stringify([from.id, input, pop]);
      const relation = relations.get(key) ?? { from, input, pop, results: [] };
      relation.results.push({ to, push });
      relations.set(key, relation);
    });
  });

  const tableWrap = document.createElement('div');
  tableWrap.className = 'transition-table-wrap';
  const table = document.createElement('table');
  table.className = 'transition-table pda-transition-table';
  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.append(
    createFormulaCell('th', 'State'),
    createFormulaCell('th', 'Input'),
    createFormulaCell('th', 'Stack top'),
    createFormulaCell('th', 'Result'),
  );
  head.appendChild(headRow);
  const body = document.createElement('tbody');
  const relationsByState = new Map();
  relations.forEach((relation) => {
    const entries = relationsByState.get(relation.from.id) ?? [];
    entries.push(relation);
    relationsByState.set(relation.from.id, entries);
  });
  state.states.forEach((automataState) => {
    const entries = relationsByState.get(automataState.id) ?? [];
    entries.forEach(({ input, pop, results }, index) => {
      const row = document.createElement('tr');
      if (index === 0) {
        const stateCell = createFormulaCell('th', `\\( ${formatStateTex(automataState.label)} \\)`);
        stateCell.className = 'pda-transition-state';
        stateCell.rowSpan = entries.length;
        row.appendChild(stateCell);
      }
      row.append(
        createFormulaCell('td', `\\( ${formatSymbolTex(input)} \\)`),
        createFormulaCell('td', `\\( ${formatSymbolTex(pop)} \\)`),
        createFormulaCell('td', `\\( ${formatTexSet([...results]
          .sort(comparePdaResultsByStateLabel)
          .map(({ to, push }) => `(${formatStateTex(to.label)}, ${push ? formatStackStringTex(push) : '\\varepsilon'})`))} \\)`),
      );
      body.appendChild(row);
    });
  });
  if (relations.size === 0) {
    const row = document.createElement('tr');
    const cell = createFormulaCell('td', '\\( \\varnothing \\)');
    cell.colSpan = 4;
    row.appendChild(cell);
    body.appendChild(row);
  }
  table.append(head, body);
  tableWrap.appendChild(table);
  container.append(tuple, components, tableWrap);
  scheduleMathTypesetting(container, statusElement);
}

function renderTmDefinition(context, tuple) {
  const { state, container, statusElement, findState } = context;
  tuple.textContent = '\\[ M = (Q, \\Sigma, \\Gamma, \\delta, q_0, B, F) \\]';
  const components = createDefinitionComponents([
    `Q = ${formatTexSet(state.states.map(({ label }) => formatStateTex(label)))}`,
    `\\Sigma = ${formatTexSet(state.alphabet.map(formatSymbolTex))}`,
    `\\Gamma = ${formatTexSet((state.tapeAlphabet ?? []).map(formatSymbolTex))}`,
    '\\delta : Q \\times \\Gamma \\rightharpoonup Q \\times \\Gamma \\times \\{L, R\\}',
    `q_0 = ${formatInitialStateTex(state.states.filter(({ isStart }) => isStart))}`,
    `B = ${state.blankSymbol ? formatSymbolTex(state.blankSymbol) : '\\varnothing'}`,
    `F = ${formatTexSet(state.states.filter(({ isAccept }) => isAccept)
      .map(({ label }) => formatStateTex(label)))}`,
  ]);

  const rows = [];
  state.transitions.forEach((transition) => {
    const from = findState(transition.from);
    const to = findState(transition.to);
    if (!from || !to) return;
    (transition.tapeOperations ?? []).forEach((operation) => {
      rows.push({ from, to, operation });
    });
  });
  rows.sort((left, right) => {
    const stateOrder = compareStatesByLabel(left.from, right.from);
    if (stateOrder !== 0) return stateOrder;
    return String(left.operation.read).localeCompare(
      String(right.operation.read),
      undefined,
      { numeric: true },
    );
  });

  const tableWrap = document.createElement('div');
  tableWrap.className = 'transition-table-wrap';
  const table = document.createElement('table');
  table.className = 'transition-table tm-transition-table';
  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.append(
    createFormulaCell('th', 'State'),
    createFormulaCell('th', 'Read'),
    createFormulaCell('th', 'Result'),
  );
  head.appendChild(headRow);
  const body = document.createElement('tbody');
  rows.forEach(({ from, to, operation }) => {
    const row = document.createElement('tr');
    row.append(
      createFormulaCell('td', `\\( ${formatStateTex(from.label)} \\)`),
      createFormulaCell('td', `\\( ${formatSymbolTex(operation.read)} \\)`),
      createFormulaCell(
        'td',
        `\\( (${formatStateTex(to.label)}, ${formatSymbolTex(operation.write)}, ${operation.move}) \\)`,
      ),
    );
    body.appendChild(row);
  });
  if (rows.length === 0) {
    const row = document.createElement('tr');
    const cell = createFormulaCell('td', '\\( \\varnothing \\)');
    cell.colSpan = 3;
    row.appendChild(cell);
    body.appendChild(row);
  }
  table.append(head, body);
  tableWrap.appendChild(table);
  container.append(tuple, components, tableWrap);
  scheduleMathTypesetting(container, statusElement);
}

function compareStatesByLabel(left, right) {
  const labelOrder = String(left.label ?? '')
    .localeCompare(String(right.label ?? ''), undefined, { numeric: true });
  if (labelOrder !== 0) return labelOrder;
  return String(left.id ?? '')
    .localeCompare(String(right.id ?? ''), undefined, { numeric: true });
}

function comparePdaResultsByStateLabel(left, right) {
  const stateOrder = compareStatesByLabel(left.to, right.to);
  if (stateOrder !== 0) return stateOrder;
  return String(left.push ?? '')
    .localeCompare(String(right.push ?? ''), undefined, { numeric: true });
}

function formatStackStringTex(value) {
  return Array.from(value).map(formatSymbolTex).join('');
}

function createFormulaCell(tagName, formula) {
  const cell = document.createElement(tagName);
  cell.textContent = formula;
  return cell;
}

function createTransitionTableStateCell(automataState) {
  const cell = document.createElement('th');
  cell.className = 'transition-state-cell';
  const content = document.createElement('span');
  content.className = 'transition-state-content';
  const marker = document.createElement('span');
  marker.className = 'transition-state-marker';
  marker.textContent = `${automataState.isStart ? '→' : ''}${automataState.isAccept ? '*' : ''}`;
  marker.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'transition-state-label';
  label.textContent = `\\( ${formatStateTex(automataState.label)} \\)`;
  content.append(marker, label);
  cell.appendChild(content);
  return cell;
}

function formatTexSet(items) {
  return items.length === 0
    ? '\\varnothing'
    : `\\left\\{ ${items.join(', ')} \\right\\}`;
}

function formatInitialStateTex(startStates) {
  if (startStates.length === 0) return '\\varnothing';
  if (startStates.length === 1) return formatStateTex(startStates[0].label);
  return formatTexSet(startStates.map(({ label }) => formatStateTex(label)));
}

function formatStateTex(label) {
  const match = String(label).match(/^([^_]+)_([^_]+)$/);
  if (!match) return `\\mathrm{${escapeTex(label)}}`;
  return `${escapeTex(match[1])}_{${escapeTex(match[2])}}`;
}

function formatSymbolTex(symbol) {
  if (symbol === epsilonSymbol) return '\\varepsilon';
  return `\\mathtt{${escapeTex(symbol)}}`;
}

function escapeTex(value) {
  return String(value).replace(/[\\{}#$%&_~^]/g, (character) => ({
    '\\': '\\backslash{}',
    '{': '\\{',
    '}': '\\}',
    '#': '\\#',
    '$': '\\$',
    '%': '\\%',
    '&': '\\&',
    '_': '\\_',
    '~': '\\sim ',
    '^': '\\hat{}',
  })[character]);
}

function scheduleMathTypesetting(container, statusElement) {
  if (!window.MathJax?.typesetPromise) {
    statusElement.classList.remove('is-ready');
    return;
  }
  window.MathJax.typesetPromise([container])
    .then(() => {
      container
        .querySelectorAll('mjx-container[tabindex], mjx-container [tabindex]')
        .forEach((element) => element.removeAttribute('tabindex'));
      statusElement.classList.add('is-ready');
    })
    .catch(() => {
      statusElement.textContent = 'Math rendering unavailable; showing TeX source.';
      statusElement.classList.remove('is-ready');
    });
}
