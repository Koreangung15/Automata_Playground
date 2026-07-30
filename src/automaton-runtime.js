import { createDfaExecution, stepDfaExecution } from './dfa-engine.js';
import { validateDfa } from './dfa-validation.js';
import { createEnfaExecution, stepEnfaExecution } from './enfa-engine.js';
import { validateEnfa } from './enfa-validation.js';
import { createNfaExecution, stepNfaExecution } from './nfa-engine.js';
import { validateNfa } from './nfa-validation.js';
import { createPdaExecution, stepPdaExecution } from './pda-engine.js';
import { validatePda } from './pda-validation.js';
import { createTmExecution, stepTmExecution } from './tm-engine.js';
import { validateTm } from './tm-validation.js';

const runtimeByType = Object.freeze({
  DFA: {
    validate: validateDfa,
    createExecution: createDfaExecution,
    stepExecution: stepDfaExecution,
  },
  NFA: {
    validate: validateNfa,
    createExecution: createNfaExecution,
    stepExecution: stepNfaExecution,
  },
  ENFA: {
    validate: validateEnfa,
    createExecution: createEnfaExecution,
    stepExecution: stepEnfaExecution,
  },
  PDA: {
    validate: validatePda,
    createExecution: createPdaExecution,
    stepExecution: stepPdaExecution,
  },
  TM: {
    validate: validateTm,
    createExecution: createTmExecution,
    stepExecution: stepTmExecution,
  },
});

export function supportsAutomatonRuntime(type) {
  return Object.hasOwn(runtimeByType, type);
}

export function validateAutomaton(type, automaton) {
  return getRuntime(type).validate(automaton);
}

export function createAutomatonExecution(type, automaton, inputSymbols) {
  return getRuntime(type).createExecution(automaton, inputSymbols);
}

export function stepAutomatonExecution(type, session) {
  return getRuntime(type).stepExecution(session);
}

function getRuntime(type) {
  const runtime = runtimeByType[type];
  if (!runtime) throw new Error(`Automaton runtime is not available for ${type}.`);
  return runtime;
}
