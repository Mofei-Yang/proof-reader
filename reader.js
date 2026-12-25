'use strict';

// Build an index of the containment tree, then validate the independent reference DAG.
function indexProof(root) {
  const nodes = new Map(), assumptions = new Map(), parents = new Map(), order = new Map();
  function visit(node, parent) {
    if (!node.id || nodes.has(node.id) || assumptions.has(node.id)) throw Error(`Duplicate or missing ID: ${node.id}`);
    nodes.set(node.id, node);
    parents.set(node.id, parent);
    for (const assumption of node.assumptions || []) {
      if (!assumption.id || nodes.has(assumption.id) || assumptions.has(assumption.id)) throw Error(`Duplicate or missing ID: ${assumption.id}`);
      assumptions.set(assumption.id, {...assumption, owner: node.id});
    }
    for (const child of node.children || []) visit(child, node.id);
    order.set(node.id, order.size);
  }
  visit(root, null);
  function ancestors(id) {
    const path = [];
    while (id !== null) { path.unshift(id); id = parents.get(id); }
    return path;
  }
  function inside(id, ancestor) { return ancestors(id).includes(ancestor); }
  for (const node of nodes.values()) {
    for (const ref of node.refs || []) {
      if (assumptions.has(ref)) {
        if (!inside(node.id, assumptions.get(ref).owner)) throw Error(`Out-of-scope assumption ${ref} in ${node.id}`);
      } else if (!nodes.has(ref)) {
        throw Error(`Unknown reference ${ref} in ${node.id}`);
      } else if (order.get(ref) >= order.get(node.id) || inside(ref, node.id)) {
        throw Error(`Reference ${ref} in ${node.id} must be an earlier completed result outside its subtree`);
      }
    }
  }
  function dependencies(id) {
    const refs = new Set();
    function collect(node) {
      for (const ref of node.refs || []) {
        if (nodes.has(ref) && !inside(ref, id)) refs.add(ref);
        if (assumptions.has(ref) && !inside(assumptions.get(ref).owner, id)) refs.add(ref);
      }
      for (const child of node.children || []) collect(child);
    }
    collect(nodes.get(id));
    return [...refs];
  }
  return {nodes, assumptions, parents, ancestors, dependencies};
}

let model;
const main = document.querySelector('#proof');
const dialog = document.querySelector('#inspection');
const inspected = document.querySelector('#inspected');
let activeId;
let mainView;
let scrollFrame = 0;

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// Keep prose as text nodes and delegate only mathematical fragments to KaTeX.
function math(text) {
  const result = element('div', 'math-text');
  const pattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    result.append(document.createTextNode(text.slice(offset, match.index)));
    const formula = element('span', match[1] !== undefined ? 'display-formula' : 'inline-formula');
    katex.render(match[1] ?? match[2], formula, {displayMode: match[1] !== undefined, throwOnError: false, trust: false});
    result.append(formula);
    offset = match.index + match[0].length;
  }
  result.append(document.createTextNode(text.slice(offset)));
  return result;
}

function makeView(root, host, onActivate, proofModel) {
  const entries = new Map();
  const introducedDefinitions = new Set();
  function render(node, isRoot) {
    const section = element('section', `proof-node${isRoot ? ' root' : ''}`);
    const heading = element('div', 'node-heading');
    heading.dataset.node = node.id;
    heading.tabIndex = 0;
    const localAssumptions = (node.assumptions || []).filter(item => !item.definition);
    const definitions = [];
    for (const ref of node.refs || []) {
      const item = proofModel.assumptions.get(ref);
      if (item?.definition && !introducedDefinitions.has(ref)) {
        introducedDefinitions.add(ref);
        definitions.push(item);
      }
    }
    const hasBody = Boolean(node.content || node.children?.length);
    const fold = element(hasBody ? 'button' : 'span', hasBody ? 'fold' : 'leaf', hasBody ? '▸' : '•');
    const label = element('div');
    const titleRow = element('div', 'title-row');
    titleRow.append(element(isRoot ? 'h1' : 'h2', 'node-title', node.title));
    label.append(titleRow);
    if (localAssumptions.length || definitions.length) {
      const local = element('div', 'local-assumptions');
      for (const item of [...localAssumptions, ...definitions]) local.append(math(item.text));
      label.append(local);
    }
    label.append(math(node.conclusion));
    heading.append(fold, label);
    section.append(heading);
    const body = element('div', 'node-body');
    body.hidden = true;
    entries.set(node.id, {section, heading, fold, body, hasBody, node});
    function setOpen(open) {
      if (!hasBody) return;
      body.hidden = !open;
      fold.textContent = open ? '▾' : '▸';
      fold.setAttribute('aria-expanded', String(open));
      fold.setAttribute('aria-label', `${open ? 'Collapse' : 'Expand'} ${node.title}`);
    }
    function toggle(event) {
      event.stopPropagation();
      onActivate(node.id);
      setOpen(body.hidden);
    }
    heading.addEventListener('click', () => onActivate(node.id));
    heading.addEventListener('focus', () => onActivate(node.id));
    heading.addEventListener('keydown', event => {
      if (event.target === heading && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        hasBody ? toggle(event) : onActivate(node.id);
      }
    });
    if (hasBody) {
      fold.addEventListener('click', toggle);
      fold.addEventListener('focus', () => onActivate(node.id));
      if (node.content) {
        const content = element('div', 'proof-content');
        content.append(math(node.content));
        body.append(content);
      }
      if (node.children?.length) {
        const actions = element('div', 'node-actions');
        for (const open of [true, false]) {
          const button = element('button', 'subtree', open ? 'Expand subtree' : 'Collapse subtree');
          button.addEventListener('click', event => { event.stopPropagation(); setTree(node, open); onActivate(node.id); });
          actions.append(button);
        }
        titleRow.append(actions);
        for (const child of node.children) body.append(render(child, false));
      }
      setOpen(true);
    }
    section.append(body);
    if (node.remarks?.length) {
      const remarks = element('details', 'remark');
      remarks.append(element('summary', '', 'Remark'));
      for (const remark of node.remarks) { const text = element('p'); text.append(math(remark)); remarks.append(text); }
      remarks.addEventListener('toggle', () => { if (remarks.open) onActivate(node.id); });
      section.append(remarks);
    }
    entries.get(node.id).setOpen = setOpen;
    return section;
  }
  function setTree(node, open) {
    entries.get(node.id).setOpen(open);
    for (const child of node.children || []) setTree(child, open);
  }
  host.append(render(root, true));
  return {entries, setTree, root};
}

function entry(title, text) {
  const item = element('div', 'context-entry');
  item.append(element('div', 'label', title), math(text));
  return item;
}
function empty(container, message) { container.append(element('p', 'empty', message)); }
function contextFor(id, containers, inspect) {
  const {breadcrumb, goal, dependencies} = containers;
  for (const container of Object.values(containers)) container.replaceChildren();
  const path = model.ancestors(id);
  const crumb = element('div', 'crumb');
  for (const ancestor of path) {
    if (crumb.childNodes.length) crumb.append(' / ');
    crumb.append(element(ancestor === id ? 'strong' : 'span', '', model.nodes.get(ancestor).title));
  }
  breadcrumb.append(crumb);
  if (path.length > 1) {
    const goals = element('details', 'ancestor-goals');
    goals.append(element('summary', '', 'Ancestor goals'));
    for (const ancestor of path.slice(0, -1)) {
      const parent = model.nodes.get(ancestor);
      goals.append(entry(parent.title, parent.conclusion));
    }
    breadcrumb.append(goals);
  }
  const node = model.nodes.get(id);
  goal.append(math(node.conclusion));
  const refs = model.dependencies(id);
  const scoped = new Map();
  for (const ancestor of path) {
    for (const item of model.nodes.get(ancestor).assumptions || []) {
      // Definitions are available throughout their scope but shown only when used.
      if (!item.definition || refs.includes(item.id) || node.refs?.includes(item.id)) scoped.set(item.id, item);
    }
  }
  for (const ref of refs) if (model.assumptions.has(ref)) scoped.set(ref, model.assumptions.get(ref));
  for (const item of scoped.values()) dependencies.append(entry(item.title, item.text));
  for (const ref of refs) {
    if (!model.nodes.has(ref)) continue;
    const dependency = model.nodes.get(ref);
    const item = entry(dependency.title, dependency.conclusion);
    const conditions = new Map((dependency.assumptions || [])
      .filter(condition => !condition.definition || dependency.refs?.includes(condition.id))
      .map(condition => [condition.id, condition]));
    for (const conditionRef of dependency.refs || []) {
      if (model.assumptions.has(conditionRef) && !scoped.has(conditionRef)) conditions.set(conditionRef, model.assumptions.get(conditionRef));
    }
    for (const condition of conditions.values()) {
      const conditionEl = element('div', 'condition');
      conditionEl.append(math(condition.text));
      item.append(conditionEl);
    }
    const button = element('button', 'inspect', 'Inspect proof');
    button.addEventListener('click', () => inspect(ref));
    item.append(button);
    dependencies.append(item);
  }
  if (!dependencies.childNodes.length) empty(dependencies, 'No dependencies.');
}
const sidebar = Object.fromEntries(['breadcrumb','goal','dependencies'].map(id => [id, document.getElementById(id)]));
const contextPanel = document.getElementById('context');
const contextToggle = document.getElementById('toggle-context');
function setContextOpen(open) {
  contextPanel.classList.toggle('context-open', open);
  contextToggle.setAttribute('aria-expanded', String(open));
}
contextToggle?.addEventListener('click', () => setContextOpen(!contextPanel.classList.contains('context-open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open && contextPanel?.classList.contains('context-open')) {
    setContextOpen(false);
    contextToggle.focus();
  }
});
window.matchMedia('(max-width: 740px)').addEventListener('change', () => {
  if (contextToggle) setContextOpen(false);
});
function setActive(id) {
  if (dialog.open || !mainView?.entries.has(id)) return;
  const changed = activeId !== id;
  mainView.entries.get(activeId)?.heading.classList.remove('active');
  activeId = id;
  mainView.entries.get(id).heading.classList.add('active');
  contextFor(id, sidebar, openInspection);
  if (changed && contextPanel) contextPanel.scrollTop = 0;
}

const inspectionStack = [];
let inspectionPosition = null;
function openInspection(id) {
  if (!dialog.open) {
    inspectionPosition = {x: window.scrollX, y: window.scrollY, contextTop: contextPanel?.scrollTop || 0};
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  inspectionStack.push(id);
  renderInspection(id);
  if (!dialog.open) dialog.showModal();
}
function renderInspection(id) {
  inspected.replaceChildren();
  if (inspectionStack.length > 1) {
    const back = element('button', '', '← Previous prerequisite');
    back.addEventListener('click', () => { inspectionStack.pop(); renderInspection(inspectionStack.at(-1)); });
    inspected.append(back);
  }
  const context = element('div', 'dialog-context');
  const containers = {};
  for (const [key, title] of [['breadcrumb',''],['goal','Current goal'],['dependencies','Dependencies']]) {
    if (title) context.append(element('h3', '', title));
    containers[key] = element('div');
    context.append(containers[key]);
  }
  inspected.append(context);
  const tree = element('div');
  inspected.append(tree);
  let view;
  function activate(nodeId) {
    if (view) for (const [key, value] of view.entries) value.heading.classList.toggle('active', key === nodeId);
    contextFor(nodeId, containers, openInspection);
  }
  view = makeView(model.nodes.get(id), tree, activate, model);
  activate(id);
  inspected.scrollTop = 0;
}
function restoreInspectionPosition() {
  if (dialog.open || !inspectionPosition) return;
  const {x, y, contextTop} = inspectionPosition;
  inspectionPosition = null;
  inspectionStack.length = 0;
  if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
  if (contextPanel) contextPanel.scrollTop = contextTop;
}
function closeInspection() {
  dialog.close();
  restoreInspectionPosition();
}
document.getElementById('close-inspection').addEventListener('click', closeInspection);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeInspection();
});
dialog.addEventListener('close', restoreInspectionPosition);

function displayProof(root) {
  const nextModel = indexProof(root);
  const host = document.createDocumentFragment();
  const nextView = makeView(root, host, setActive, nextModel);
  if (dialog.open) closeInspection();
  inspectionStack.length = 0;
  inspected.replaceChildren();
  model = nextModel;
  mainView = nextView;
  main.replaceChildren(host);
  if (contextToggle) setContextOpen(false);
  setActive(root.id);
  window.scrollTo(0, 0);
  document.querySelector('#context')?.scrollTo(0, 0);
}

displayProof(proof);
document.getElementById('expand').addEventListener('click', () => { mainView.setTree(mainView.root, true); setActive(mainView.root.id); });
document.getElementById('collapse').addEventListener('click', () => { mainView.setTree(mainView.root, false); mainView.entries.get(mainView.root.id).setOpen(true); setActive(mainView.root.id); });

// JavaScript proof files use the same `const proof = {...}` format as proof.js.
// Run them in a separate, sandboxed document and receive only their data.
function readJavaScriptProof(source) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.setAttribute('sandbox', 'allow-scripts');
    const encodedSource = JSON.stringify(source).replace(/</g, '\\u003c');
    frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; base-uri 'none'; form-action 'none'">
      <script>try {
        const data = new Function(${encodedSource} + '\\n;return proof;')();
        parent.postMessage({data}, '*');
      } catch (error) { parent.postMessage({error: String(error)}, '*'); }</script>`;
    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
    }
    function receive(event) {
      if (event.source !== frame.contentWindow) return;
      cleanup();
      if (event.data?.error) reject(Error(event.data.error));
      else resolve(event.data?.data);
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(Error('Could not read the JavaScript proof.'));
    }, 5000);
    window.addEventListener('message', receive);
    document.body.append(frame);
  });
}

function validateProofData(node) {
  const isText = value => typeof value === 'string';
  if (!node || ![node.id, node.title, node.conclusion].every(isText)) {
    throw Error('Each proof node needs a string id, title and conclusion.');
  }
  if (node.content !== undefined && !isText(node.content)) throw Error('Proof content must be text.');
  for (const key of ['children', 'assumptions', 'refs', 'remarks']) {
    if (node[key] !== undefined && !Array.isArray(node[key])) throw Error(`${key} must be an array.`);
  }
  for (const item of node.assumptions || []) {
    if (!item || ![item.id, item.title, item.text].every(isText)) throw Error('Each assumption needs a string id, title and text.');
  }
  if (![...(node.refs || []), ...(node.remarks || [])].every(isText)) throw Error('References and remarks must be strings.');
  for (const child of node.children || []) validateProofData(child);
}

const fileInput = document.getElementById('proof-file');
const fileStatus = document.getElementById('file-status');
let selection = 0;
fileInput?.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.value = '';
  const request = ++selection;
  fileStatus.classList.remove('error');
  fileStatus.textContent = `Opening ${file.name}…`;
  try {
    const source = await file.text();
    const root = /\.js$/i.test(file.name) ? await readJavaScriptProof(source) : JSON.parse(source);
    if (request !== selection) return;
    validateProofData(root);
    displayProof(root);
    fileStatus.textContent = file.name;
  } catch (error) {
    if (request !== selection) return;
    fileStatus.classList.add('error');
    fileStatus.textContent = `Could not open ${file.name}: ${error.message}`;
  }
});

// A reading line near the upper third of the viewport tracks ordinary scrolling.
window.addEventListener('scroll', () => {
  if (dialog.open || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (dialog.open) return;
    const headerBottom = document.querySelector('header').getBoundingClientRect().bottom;
    const line = Math.max(headerBottom + 20, window.innerHeight * 0.30);
    let nearest = null, distance = Infinity, containing = null;
    for (const [id, {heading, section}] of mainView.entries) {
      if (!heading.getClientRects().length) continue;
      const bounds = section.getBoundingClientRect();
      if (bounds.top <= line && bounds.bottom >= line) containing = id;
      const rect = heading.getBoundingClientRect();
      if (rect.bottom < headerBottom || rect.top > window.innerHeight) continue;
      const gap = Math.abs(rect.top - line);
      if (gap < distance) { nearest = id; distance = gap; }
    }
    nearest = containing || nearest;
    if (nearest && nearest !== activeId) setActive(nearest);
  });
}, {passive:true});
