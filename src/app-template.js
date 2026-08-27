export function createAppMarkup(automataTypes) {
  return `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand">
          <span class="brand-mark">A</span>
          <div>
            <h1>Automata Playground</h1>
            <p>Drag elements from the left palette. Right-click nodes or edges to edit properties.</p>
          </div>
        </div>
        <nav class="toolbar" aria-label="Main toolbar">
          <select id="automata-type" aria-label="Automata type">
            ${automataTypes.map((type) => `<option value="${type}">${type}</option>`).join('')}
          </select>
          <button id="fit-view" type="button">Fit View</button>
          <button id="undo-edit" type="button" disabled>Undo</button>
          <button id="redo-edit" type="button" disabled>Redo</button>
          <button id="reset-graph" type="button">Reset</button>
          <button id="save-json" type="button">Save</button>
          <button id="load-json" type="button">Load</button>
          <input id="load-json-input" type="file" accept="application/json,.json" hidden />
        </nav>
      </header>

      <main class="workspace">
        <nav class="mobile-panel-nav" role="tablist" aria-label="Workspace panels">
          <button type="button" role="tab" data-mobile-panel="build" aria-controls="build-panel" aria-selected="true">Build</button>
          <button type="button" role="tab" data-mobile-panel="definition" aria-controls="definition-panel" aria-selected="false" tabindex="-1">Definition</button>
          <button type="button" role="tab" data-mobile-panel="run" aria-controls="run-panel" aria-selected="false" tabindex="-1">Run</button>
          <button type="button" role="tab" data-mobile-panel="activity" aria-controls="activity-panel" aria-selected="false" tabindex="-1">Activity</button>
        </nav>

        <aside id="build-panel" class="panel element-panel" aria-label="Element palette">
          <h2>Elements</h2>
          <div class="palette-list">
            <div class="palette-item" draggable="true" data-tool="state">
              <span class="palette-icon state-icon"></span>
              <div><strong>State</strong><small>Drag to canvas</small></div>
            </div>
            <div class="palette-item" draggable="true" data-tool="transition">
              <span class="palette-icon edge-icon"></span>
              <div><strong>Transition</strong><small>Drag to canvas</small></div>
            </div>
          </div>

          <section class="panel-section symbols-section">
            <h3>Symbols</h3>
            <div class="symbol-alphabet-group">
              <h4>Alphabet <span>Σ</span></h4>
              <div id="alphabet-editor" class="alphabet-editor">
                <div id="alphabet-chips" class="alphabet-chips"></div>
                <input
                  id="alphabet-symbol-input"
                  type="text"
                  aria-label="Add Symbol"
                  placeholder="Add Symbol"
                  autocomplete="off"
                />
              </div>
              <p id="alphabet-error" class="alphabet-error" hidden></p>
            </div>
          </section>

          <section id="stack-editor-section" class="panel-section symbols-section" hidden>
            <h3>Stack Alphabets</h3>
            <div class="symbol-alphabet-group">
              <h4>Alphabet <span>Γ</span></h4>
              <div id="stack-alphabet-editor" class="alphabet-editor">
                <div id="stack-alphabet-chips" class="alphabet-chips"></div>
                <input id="stack-alphabet-input" type="text" aria-label="Add Stack Alphabet" placeholder="Add Stack Alphabet" autocomplete="off" />
              </div>
              <p id="stack-alphabet-error" class="alphabet-error" hidden></p>
              <label>Initial Stack Alphabet <select id="initial-stack-symbol-input" aria-label="Initial Stack Alphabet"></select></label>
            </div>
          </section>

          <section id="tape-editor-section" class="panel-section symbols-section" hidden>
            <h3>Tape Symbols</h3>
            <div class="symbol-alphabet-group">
              <h4>Alphabet <span>Γ</span></h4>
              <div id="tape-alphabet-editor" class="alphabet-editor">
                <div id="tape-alphabet-chips" class="alphabet-chips"></div>
                <input id="tape-alphabet-input" type="text" aria-label="Add Tape Symbol" placeholder="Add Tape Symbol" autocomplete="off" />
              </div>
              <p id="tape-alphabet-error" class="alphabet-error" hidden></p>
              <label>Blank Symbol <select id="blank-symbol-input" aria-label="Blank Symbol"></select></label>
            </div>
          </section>

          <section id="definition-panel" class="panel-section definition-panel" aria-label="Formal automaton definition">
            <div class="definition-header">
              <h2>Formal Definition</h2>
              <span id="definition-type">DFA</span>
            </div>
            <div id="dfa-definition" class="dfa-definition"></div>
            <p id="mathjax-status" class="mathjax-status">Rendering mathematics…</p>
          </section>

        </aside>

        <div class="column-resizer" data-resizer="elements" role="separator" aria-label="Resize elements panel" aria-orientation="vertical" tabindex="0"></div>

        <section class="canvas-area" aria-label="Graph editor">
          <div class="canvas-header">
            <div>
              <h2><span id="canvas-type">DFA</span> Editor</h2>
            </div>
            <div class="canvas-status">
              <span id="state-count">0 states</span>
              <span id="transition-count">0 transitions</span>
            </div>
          </div>

          <section id="activity-panel" class="activity-panel is-info" aria-live="polite">
            <div class="activity-copy">
              <strong id="activity-title">Status</strong>
              <p id="activity-message">Canvas ready.</p>
              <details id="activity-details" hidden>
                <summary>Show affected items</summary>
                <ul id="activity-impact-list" class="activity-impact-list"></ul>
              </details>
            </div>
            <div id="activity-actions" class="activity-actions" hidden>
              <button id="activity-cancel" type="button">Cancel</button>
              <button id="activity-accept" class="danger-button" type="button">Remove</button>
            </div>
          </section>

          <div class="canvas-frame">
            <svg id="graph-canvas" class="graph-canvas" viewBox="0 0 900 560" aria-label="Automata graph canvas">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z"></path>
                </marker>
              </defs>
              <g id="board-layer"></g>
              <g id="edge-layer"></g>
              <g id="node-layer"></g>
            </svg>
          </div>

        </section>

        <div class="column-resizer" data-resizer="rightSidebar" role="separator" aria-label="Resize right sidebar" aria-orientation="vertical" tabindex="0"></div>

        <aside id="run-panel" class="panel right-sidebar" aria-label="Automaton execution">
          <section class="animation-panel" aria-label="Automaton execution">
            <h2>Execution</h2>
            <div id="execution-result" class="execution-result is-ready" role="status" aria-live="polite">
              <span>Result</span><strong>Ready</strong>
            </div>
            <section class="execution-card-list" aria-label="Automaton execution controls">
              <section class="execution-card execution-tools-card">
              <h3>Run Controls</h3>
              <div class="runner-actions">
                <button id="run-dfa" class="primary-button" type="button">Run</button>
                <button id="step-dfa" type="button">Step</button>
                <button id="previous-step" type="button" disabled>Previous</button>
                <button id="stop-dfa" class="danger-outline-button" type="button">Stop</button>
              </div>
              <label class="speed-control">
                <span>Speed</span>
                <input id="execution-speed" type="range" min="0.25" max="2" step="0.25" value="1" />
                <output id="execution-speed-value" for="execution-speed">1×</output>
              </label>
              </section>
              <section class="execution-card execution-input-card">
              <h3>Input</h3>
              <label class="runner-string">String <input id="runner-input" type="text" value="1010" /></label>
              </section>
              <section class="execution-card execution-configuration-card">
              <h3>Configuration</h3>
              <div id="input-progress" class="input-progress" aria-label="Input progress"></div>
              <div id="tm-configuration" class="tm-configuration" aria-label="TM instantaneous configuration" hidden></div>
              <section id="pda-stack-viewer" class="pda-stack-viewer" aria-label="PDA stack contents" hidden>
                <div class="pda-stack-viewer-header">
                  <h3>Stack</h3>
                  <span id="pda-stack-viewer-status">Initial configuration</span>
                </div>
                <div id="pda-stack-configurations" class="pda-stack-configurations"></div>
              </section>
              <section id="tm-tape-viewer" class="tm-tape-viewer" aria-label="TM tape contents" hidden>
                <div class="tm-tape-viewer-header">
                  <h3>Tape</h3>
                  <span id="tm-tape-viewer-status">Head at 0</span>
                </div>
                <div id="tm-tape-cells" class="tm-tape-cells"></div>
                <div id="tm-computed-output" class="tm-computed-output" hidden>
                  <span>Computed output</span>
                  <strong></strong>
                </div>
              </section>
              </section>
            </section>
            <section class="panel-section animation-log-section execution-card">
              <h3>Log</h3>
              <div class="side-log"><span id="run-log-text" aria-live="polite">Not executed yet.</span></div>
            </section>
          </section>

        </aside>
      </main>

      <form id="context-menu" class="context-menu" hidden>
        <strong id="context-title">Properties</strong>
        <fieldset class="symbol-field">
          <legend>Transition symbols</legend>
          <div id="context-symbols" class="symbol-options"></div>
        </fieldset>
        <fieldset class="pda-operation-field" hidden>
          <legend>Stack operations</legend>
          <div id="context-stack-operations" class="pda-operation-rows"></div>
          <div>
            <small>Insert into Push</small>
            <div id="context-push-symbol-chips" class="pda-push-symbol-chips"></div>
          </div>
          <p id="context-push-error" class="alphabet-error" hidden></p>
          <button id="context-add-stack-operation" class="pda-operation-add" type="button">+ Add operation</button>
          <small>Choose the input and popped stack top, then enter the string to push. Leave Push empty for ε.</small>
        </fieldset>
        <fieldset class="tm-operation-field" hidden>
          <legend>Tape operations</legend>
          <div id="context-tape-operations" class="tm-operation-rows"></div>
          <button id="context-add-tape-operation" class="tm-operation-add" type="button">+ Add operation</button>
          <small>Choose the symbol to read, the symbol to write, and an L or R head movement.</small>
        </fieldset>
        <label class="checkbox-row node-only">
          <input id="context-start" type="checkbox" /> Start state
        </label>
        <label class="checkbox-row node-only">
          <input id="context-accept" type="checkbox" /> Accept state
        </label>
        <div class="context-actions">
          <button id="context-straighten" class="transition-only" type="button">Straighten</button>
          <button id="context-delete" type="button">Delete</button>
        </div>
      </form>

    </div>
  `;
}
