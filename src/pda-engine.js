import { pdaEpsilon } from './pda-validation.js';

export const pdaExecutionLimits = Object.freeze({
  maxConfigurations: 10000,
  maxEpsilonStepsPerBranch: 1000,
  maxStackDepth: 256,
  maxWorkPerFrame: 500,
});

const configurationKey = ({ stateId, inputIndex, stack }) => JSON.stringify([stateId, inputIndex, stack]);
const copyConfiguration = (configuration) => ({ ...configuration, stack: [...configuration.stack] });
const isAccepting = (pda, inputLength, configuration) =>
  configuration.inputIndex === inputLength && pda.states.some(({ id, isAccept }) => id === configuration.stateId && isAccept);

export function createPdaExecution(pda, inputSymbols, limits = {}) {
  const start = pda.states.find(({ isStart }) => isStart);
  if (!start) throw new Error('Cannot execute a PDA without a start state.');
  const initial = { stateId: start.id, inputIndex: 0, stack: [pda.initialStackSymbol], epsilonSteps: 0 };
  return {
    pda,
    inputSymbols: [...inputSymbols],
    limits: { ...pdaExecutionLimits, ...(typeof limits === 'number' ? { maxConfigurations: limits } : limits) },
    inputIndex: 0,
    currentStateIds: [start.id],
    configurations: [initial],
    visitedConfigurationKeys: [configurationKey(initial)],
    exploredConfigurations: 1,
    expansion: null,
    prunedBranches: 0,
    limitReasons: [],
    status: 'running',
    accepted: false,
    lastTransitionIds: [],
  };
}

function recordLimit(session, reason) {
  session.prunedBranches += 1;
  if (!session.limitReasons.includes(reason)) session.limitReasons.push(reason);
}

export function stepPdaExecution(session) {
  const acceptingCurrent = session.configurations.find((configuration) =>
    isAccepting(session.pda, session.inputSymbols.length, configuration));
  if (acceptingCurrent) {
    session.status = 'completed';
    session.accepted = true;
    return createStepResult(session, [], [acceptingCurrent], false);
  }

  if (!session.expansion) {
    session.expansion = {
      sources: session.configurations.map(copyConfiguration),
      sourceIndex: 0,
      nextConfigurations: [],
    };
  }
  const expansion = session.expansion;
  const visited = new Set(session.visitedConfigurationKeys);
  const moves = [];
  let work = 0;
  let configurationLimitReached = false;

  while (expansion.sourceIndex < expansion.sources.length && work < session.limits.maxWorkPerFrame) {
    const fromConfiguration = expansion.sources[expansion.sourceIndex++];
    work += 1;
    const top = fromConfiguration.stack.at(-1);
    session.pda.transitions.filter(({ from }) => from === fromConfiguration.stateId).forEach((transition) => {
      (transition.stackOperations ?? []).forEach((operation, operationIndex) => {
        const consumesInput = operation.input !== pdaEpsilon;
        if (operation.pop !== top || (consumesInput && session.inputSymbols[fromConfiguration.inputIndex] !== operation.input)) return;
        const epsilonSteps = consumesInput ? 0 : fromConfiguration.epsilonSteps + 1;
        if (epsilonSteps > session.limits.maxEpsilonStepsPerBranch) {
          recordLimit(session, 'epsilon-step-limit');
          return;
        }
        const stack = fromConfiguration.stack.slice(0, -1);
        stack.push(...operation.push);
        if (stack.length > session.limits.maxStackDepth) {
          recordLimit(session, 'stack-depth-limit');
          return;
        }
        const toConfiguration = {
          stateId: transition.to,
          inputIndex: fromConfiguration.inputIndex + (consumesInput ? 1 : 0),
          stack,
          epsilonSteps,
        };
        const key = configurationKey(toConfiguration);
        if (visited.has(key)) return;
        if (visited.size >= session.limits.maxConfigurations) {
          configurationLimitReached = true;
          recordLimit(session, 'configuration-limit');
          return;
        }
        visited.add(key);
        expansion.nextConfigurations.push(toConfiguration);
        moves.push({
          transitionId: transition.id,
          operationIndex,
          operation: { ...operation },
          from: copyConfiguration(fromConfiguration),
          to: copyConfiguration(toConfiguration),
        });
      });
    });
    if (configurationLimitReached) break;
  }

  session.visitedConfigurationKeys = [...visited];
  session.exploredConfigurations = visited.size;
  session.configurations = expansion.nextConfigurations.map(copyConfiguration);
  session.currentStateIds = [...new Set(session.configurations.map(({ stateId }) => stateId))];
  session.inputIndex = session.configurations.length === 0
    ? Math.min(session.inputSymbols.length, ...expansion.sources.map(({ inputIndex }) => inputIndex))
    : Math.min(...session.configurations.map(({ inputIndex }) => inputIndex));
  session.lastTransitionIds = [...new Set(moves.map(({ transitionId }) => transitionId))];
  const workPending = !configurationLimitReached && expansion.sourceIndex < expansion.sources.length;

  if (configurationLimitReached) {
    session.status = 'limit';
    session.expansion = null;
  } else if (!workPending) {
    session.expansion = null;
    if (session.configurations.some((configuration) => isAccepting(session.pda, session.inputSymbols.length, configuration))) {
      session.status = 'completed';
      session.accepted = true;
    } else if (session.configurations.length === 0) {
      session.status = session.prunedBranches > 0 ? 'limit' : 'completed';
      session.accepted = false;
    }
  }
  return createStepResult(session, moves, session.configurations, workPending);
}

function createStepResult(session, moves, configurations, workPending) {
  return {
    moves,
    configurations: configurations.map(copyConfiguration),
    fromStateIds: [...new Set(moves.map(({ from }) => from.stateId))],
    toStateIds: [...new Set(configurations.map(({ stateId }) => stateId))],
    transitionIds: [...session.lastTransitionIds],
    status: session.status,
    accepted: session.accepted,
    workPending,
    prunedBranches: session.prunedBranches,
    limitReasons: [...session.limitReasons],
  };
}

export function executePda(pda, inputSymbols, limits = {}) {
  const session = createPdaExecution(pda, inputSymbols, limits);
  while (session.status === 'running') stepPdaExecution(session);
  return {
    accepted: session.accepted,
    status: session.status === 'limit' ? 'limit' : 'completed',
    configurations: session.exploredConfigurations,
    transitionIds: [...session.lastTransitionIds],
    limitReasons: [...session.limitReasons],
  };
}
