export function captureExecutionSession(session) {
  return {
    currentStateId: session.currentStateId,
    currentStateIds: session.currentStateIds ? [...session.currentStateIds] : undefined,
    inputIndex: session.inputIndex,
    status: session.status,
    accepted: session.accepted,
    computationStatus: session.computationStatus,
    computedOutput: session.computedOutput,
    computationErrors: session.computationErrors
      ? [...session.computationErrors]
      : undefined,
    lastTransitionId: session.lastTransitionId,
    lastTransitionIds: session.lastTransitionIds ? [...session.lastTransitionIds] : undefined,
    lastOperationIndex: session.lastOperationIndex,
    headPosition: session.headPosition,
    stepCount: session.stepCount,
    tape: session.tape ? new Map(session.tape) : undefined,
    configurations: session.configurations?.map(copyConfiguration),
    visitedConfigurationKeys: session.visitedConfigurationKeys
      ? [...session.visitedConfigurationKeys]
      : undefined,
    exploredConfigurations: session.exploredConfigurations,
    expansion: session.expansion ? {
      sources: session.expansion.sources.map(copyConfiguration),
      sourceIndex: session.expansion.sourceIndex,
      nextConfigurations: session.expansion.nextConfigurations.map(copyConfiguration),
    } : null,
    prunedBranches: session.prunedBranches,
    limitReasons: session.limitReasons ? [...session.limitReasons] : undefined,
  };
}

export function restoreExecutionSession(session, snapshot) {
  session.currentStateId = snapshot.currentStateId;
  if (snapshot.currentStateIds) session.currentStateIds = [...snapshot.currentStateIds];
  session.inputIndex = snapshot.inputIndex;
  session.status = snapshot.status;
  session.accepted = snapshot.accepted;
  session.computationStatus = snapshot.computationStatus;
  session.computedOutput = snapshot.computedOutput;
  if (snapshot.computationErrors) {
    session.computationErrors = [...snapshot.computationErrors];
  }
  session.lastTransitionId = snapshot.lastTransitionId;
  if (snapshot.lastTransitionIds) session.lastTransitionIds = [...snapshot.lastTransitionIds];
  session.lastOperationIndex = snapshot.lastOperationIndex;
  session.headPosition = snapshot.headPosition;
  session.stepCount = snapshot.stepCount;
  if (snapshot.tape) session.tape = new Map(snapshot.tape);
  if (snapshot.configurations) {
    session.configurations = snapshot.configurations.map(copyConfiguration);
  }
  if (snapshot.visitedConfigurationKeys) {
    session.visitedConfigurationKeys = [...snapshot.visitedConfigurationKeys];
  }
  session.exploredConfigurations = snapshot.exploredConfigurations;
  session.expansion = snapshot.expansion ? {
    sources: snapshot.expansion.sources.map(copyConfiguration),
    sourceIndex: snapshot.expansion.sourceIndex,
    nextConfigurations: snapshot.expansion.nextConfigurations.map(copyConfiguration),
  } : null;
  session.prunedBranches = snapshot.prunedBranches;
  if (snapshot.limitReasons) session.limitReasons = [...snapshot.limitReasons];
}

function copyConfiguration(configuration) {
  return { ...configuration, stack: [...configuration.stack] };
}
