import { pdaEpsilon } from './pda-validation.js';

export function createInitialPresentation(type, session, getStateLabel) {
  const activeStateIds = getActiveStateIds(session);
  if (type !== 'ENFA') {
    return { frames: [], stateFrameIds: activeStateIds };
  }
  const closureStateIds = [...session.currentStateIds];
  const transitionIds = [...session.initialClosureTransitionIds];
  if (transitionIds.length === 0) {
    return { frames: [], stateFrameIds: closureStateIds };
  }
  return {
    stateFrameIds: [session.initialStateId],
    frames: [
      createTransitionFrame(
        [session.initialStateId],
        transitionIds,
        null,
        'epsilon',
      ),
      {
        phase: 'state',
        stateIds: closureStateIds,
        logMessage: formatEpsilonClosureLog(
          [session.initialStateId],
          closureStateIds,
          getStateLabel,
        ),
      },
    ],
  };
}

export function createStepPresentationFrames({
  type,
  result,
  symbolIndex,
  session,
  getStateLabel,
}) {
  if (type === 'PDA') {
    return createPdaPresentationFrames(result, session, getStateLabel);
  }
  if (type === 'TM') {
    return createTmPresentationFrames(result, session, getStateLabel);
  }
  if (result.symbol === undefined) {
    return [{
      phase: 'state',
      stateIds: getActiveStateIds(session),
      finalize: result.status !== 'running',
    }];
  }

  if (type !== 'ENFA') {
    const fromStateIds = result.fromStateIds ?? [result.fromStateId].filter(Boolean);
    const toStateIds = result.toStateIds ?? [result.toStateId].filter(Boolean);
    const transitionIds = result.transitionIds ?? [result.transitionId].filter(Boolean);
    return [
      createTransitionFrame(fromStateIds, transitionIds, symbolIndex, 'input'),
      {
        phase: 'state',
        stateIds: toStateIds,
        logMessage: formatInputStepLog({
          symbol: result.symbol,
          symbolIndex,
          fromStateIds,
          toStateIds,
          getStateLabel,
        }),
        finalize: result.status !== 'running',
      },
    ];
  }

  const frames = [
    createTransitionFrame(
      result.fromStateIds,
      result.symbolTransitionIds,
      symbolIndex,
      'input',
    ),
    {
      phase: 'state',
      stateIds: result.moveStateIds,
      logMessage: formatInputStepLog({
        symbol: result.symbol,
        symbolIndex,
        fromStateIds: result.fromStateIds,
        toStateIds: result.moveStateIds,
        getStateLabel,
      }),
    },
  ];
  if (result.epsilonTransitionIds.length > 0) {
    frames.push(createTransitionFrame(
      result.moveStateIds,
      result.epsilonTransitionIds,
      null,
      'epsilon',
    ));
  }
  frames.push({
    phase: 'state',
    stateIds: result.toStateIds,
    logMessage: formatEpsilonClosureLog(
      result.moveStateIds,
      result.toStateIds,
      getStateLabel,
    ),
    finalize: result.status !== 'running',
  });
  return frames;
}

export function formatExecutionStartLog(
  type,
  session,
  stateIds,
  getStateLabel,
) {
  const input = session.inputSymbols.join('') || pdaEpsilon;
  if (type === 'PDA') {
    return `Start: ${formatPdaConfiguration(
      session.configurations[0],
      session,
      getStateLabel,
    )}`;
  }
  if (type === 'TM') {
    return `Start: ${getStateLabel(session.currentStateId)} | head ${session.headPosition} | tape "${input}"`;
  }
  return `Start: ${formatExecutionStates(stateIds, getStateLabel)} | input "${input}"`;
}

export function toStackViewerConfigurations(configurations, getStateLabel) {
  return configurations.map(({ stateId, stack }) => ({
    stateLabel: getStateLabel(stateId),
    stack,
  }));
}

export function formatTmConfiguration(session, getStateLabel) {
  const parts = getTmConfigurationParts(session, getStateLabel);
  return `${parts.left}${parts.state}${parts.right}`;
}

export function formatTmConfigurationTex(session, getStateLabel) {
  const { left, state, right } = getTmConfigurationParts(
    session,
    getStateLabel,
  );
  return `\\( ${formatTapeStringTex(left)}\\;${formatStateTex(state)}\\;${formatTapeStringTex(right)} \\)`;
}

export function getTmComputationPresentation(session) {
  if (session.computationStatus === 'computed') {
    const output = session.computedOutput || 'ε';
    return {
      badgeStatus: 'accepted',
      badgeText: 'Accepted & Computable',
      logMessage: `Accepted & computable. Output: ${output}.`,
      helpMessage: `Accepted and computed output ${output}.`,
      helpType: 'success',
    };
  }
  if (session.computationStatus === 'invalid-output') {
    return {
      badgeStatus: 'invalid',
      badgeText: 'Accepted & Non-computable',
      logMessage: `Accepted & non-computable: ${formatTmComputationErrors(session.computationErrors)}.`,
      helpMessage: 'Accepted, but the final tape does not represent a computable output word in Σ*.',
      helpType: 'error',
    };
  }
  return {
    badgeStatus: 'rejected',
    badgeText: 'Rejected',
    logMessage: 'Rejected.',
    helpMessage: 'The machine halted outside a final state.',
    helpType: 'error',
  };
}

function getTmConfigurationParts(session, getStateLabel) {
  const blank = session.tm.blankSymbol;
  const positions = [...session.tape.keys()];
  const firstPosition = positions.length > 0
    ? Math.min(session.headPosition, ...positions)
    : session.headPosition;
  const lastPosition = positions.length > 0
    ? Math.max(session.headPosition, ...positions)
    : session.headPosition;
  const symbols = [];
  for (let position = firstPosition; position <= lastPosition; position += 1) {
    symbols.push(session.tape.get(position) ?? blank);
  }
  const headOffset = session.headPosition - firstPosition;
  const left = symbols.slice(0, headOffset).join('');
  const right = symbols.slice(headOffset).join('') || blank;
  return {
    left,
    state: getStateLabel(session.currentStateId),
    right,
  };
}

function formatTmComputationErrors(errors = []) {
  const labels = {
    HEAD_NOT_AT_OUTPUT_START: 'head is not at the first nonblank symbol',
    NONCONTIGUOUS_OUTPUT: 'nonblank output symbols are not contiguous',
    OUTPUT_SYMBOL_OUTSIDE_INPUT_ALPHABET: 'output contains a symbol outside Σ',
  };
  return errors.map((error) => labels[error] ?? error).join(', ') ||
    'output does not represent a word in Σ*';
}

export function copyPresentationFrame(frame) {
  return {
    ...frame,
    stateIds: [...frame.stateIds],
    ...(frame.transitionIds ? { transitionIds: [...frame.transitionIds] } : {}),
    ...(frame.configurations ? {
      configurations: frame.configurations.map(copyConfiguration),
    } : {}),
  };
}

export function copyTransitionFrame(frame) {
  if (!frame) return null;
  return {
    stateIds: [...frame.stateIds],
    transitionIds: [...frame.transitionIds],
    symbolIndex: Array.isArray(frame.symbolIndex)
      ? [...frame.symbolIndex]
      : frame.symbolIndex,
    kind: frame.kind,
  };
}

export function getActiveStateIds(session) {
  return session.currentStateIds ?? [session.currentStateId].filter(Boolean);
}

export function formatPdaLimitReasons(reasons = []) {
  const labels = {
    'configuration-limit': 'maximum configurations',
    'epsilon-step-limit': 'maximum consecutive ε-steps',
    'stack-depth-limit': 'maximum stack depth',
  };
  return reasons.map((reason) => labels[reason] ?? reason).join(', ') ||
    'unspecified limit';
}

function createPdaPresentationFrames(result, session, getStateLabel) {
  const formatConfiguration = (configuration) =>
    formatPdaConfiguration(configuration, session, getStateLabel);
  if (result.moves.length === 0) {
    return [{
      phase: 'state',
      stateIds: result.toStateIds,
      configurations: result.configurations,
      logMessage: result.workPending
        ? 'Exploration continues in the next frame (work budget reached).'
        : result.configurations.length > 0
          ? `Configuration: ${result.configurations.map(formatConfiguration).join(', ')}.`
          : 'No reachable configuration remains.',
      finalize: result.status !== 'running',
    }];
  }
  const allEpsilon = result.moves.every(
    ({ operation }) => operation.input === pdaEpsilon,
  );
  const consumedInputIndices = [...new Set(
    result.moves
      .filter(({ operation }) => operation.input !== pdaEpsilon)
      .map(({ from }) => from.inputIndex),
  )];
  return [
    createTransitionFrame(
      result.fromStateIds,
      result.transitionIds,
      consumedInputIndices,
      allEpsilon ? 'epsilon' : 'input',
    ),
    {
      phase: 'state',
      stateIds: result.toStateIds,
      configurations: result.configurations,
      logMessage: result.moves
        .map((move) => formatPdaMove(move, formatConfiguration))
        .join('\n'),
      finalize: result.status !== 'running',
    },
  ];
}

function createTmPresentationFrames(result, session, getStateLabel) {
  if (!result.transitionId) {
    const logMessage = result.reason === 'MISSING_TRANSITION'
      ? `Halt: no operation for ${getStateLabel(result.currentStateId)} reading "${result.read}".`
      : result.status === 'limit'
        ? 'Step limit reached.'
        : undefined;
    return [{
      phase: 'state',
      stateIds: getActiveStateIds(session),
      logMessage,
      finalize: result.status !== 'running',
    }];
  }

  return [
    createTransitionFrame(
      [result.fromStateId],
      [result.transitionId],
      null,
      'tape',
    ),
    {
      phase: 'state',
      stateIds: [result.toStateId],
      logMessage: [
        `Step ${result.stepCount}: read "${result.read}", write "${result.write}", move ${result.move}`,
        `${getStateLabel(result.fromStateId)} -> ${getStateLabel(result.toStateId)}`,
        `head ${result.fromHeadPosition} -> ${result.toHeadPosition}`,
      ].join(' | '),
      finalize: result.status !== 'running',
    },
  ];
}

function formatInputStepLog({
  symbol,
  symbolIndex,
  fromStateIds,
  toStateIds,
  getStateLabel,
}) {
  const stepLabel = Number.isInteger(symbolIndex)
    ? `Step ${symbolIndex + 1}`
    : 'Step';
  return [
    `${stepLabel}: "${symbol}"`,
    `${formatExecutionStates(fromStateIds, getStateLabel)} -> ${formatExecutionStates(toStateIds, getStateLabel)}`,
  ].join(' | ');
}

function formatEpsilonClosureLog(fromStateIds, toStateIds, getStateLabel) {
  return [
    'ε-closure',
    `${formatExecutionStates(fromStateIds, getStateLabel)} -> ${formatExecutionStates(toStateIds, getStateLabel)}`,
  ].join(' | ');
}

function formatPdaMove({ operation, from, to }, formatConfiguration) {
  return [
    `${formatConfiguration(from)} -> ${formatConfiguration(to)}`,
    `${operation.input}, ${operation.pop}->${operation.push || pdaEpsilon}`,
  ].join(' | ');
}

function formatPdaConfiguration(configuration, session, getStateLabel) {
  const remainingInput =
    session.inputSymbols.slice(configuration.inputIndex).join('') || pdaEpsilon;
  const stack = configuration.stack.join('') || pdaEpsilon;
  return `(${getStateLabel(configuration.stateId)}, ${remainingInput}, ${stack})`;
}

function formatExecutionStates(stateIds, getStateLabel) {
  if (stateIds.length === 0) return '∅';
  const labels = stateIds.map(getStateLabel);
  return labels.length === 1 ? labels[0] : `{${labels.join(', ')}}`;
}

function createTransitionFrame(stateIds, transitionIds, symbolIndex, kind) {
  return {
    phase: 'transition',
    stateIds: [...stateIds],
    transitionIds: [...transitionIds],
    symbolIndex,
    kind,
  };
}

function copyConfiguration(configuration) {
  return { ...configuration, stack: [...configuration.stack] };
}

function formatTapeStringTex(value) {
  return Array.from(value)
    .map((symbol) => `\\mathtt{${escapeTex(symbol)}}`)
    .join('');
}

function formatStateTex(label) {
  const match = String(label).match(/^([^_]+)_([^_]+)$/);
  if (!match) return `\\mathrm{${escapeTex(label)}}`;
  return `${escapeTex(match[1])}_{${escapeTex(match[2])}}`;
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
