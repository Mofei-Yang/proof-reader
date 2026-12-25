'use strict';
const results = document.getElementById('results');
function check(condition, description) {
  results.append(`${condition ? 'PASS' : 'FAIL'} ${description}\n`);
  if (!condition) throw Error(description);
}
function rejects(data) {
  try { indexProof(data); return false; } catch { return true; }
}
check(model.ancestors('compose').length === 4, 'Four containment levels');
check(model.dependencies('error').includes('family'), 'Cross-branch reference');
check(model.dependencies('quadratic').includes('difference'), 'Aggregate external dependencies');
check(!model.dependencies('quadratic').includes('common'), 'Internal results stay inside the section');
check(rejects({id:'a',children:[{id:'b',refs:['unknown']}]}), 'Reject unknown ID');
check(rejects({id:'a',children:[{id:'b',refs:['c']},{id:'c',refs:['b']}]}), 'Reject circular references');
check(rejects({id:'a',children:[{id:'b',assumptions:[{id:'local'}]},{id:'c',refs:['local']}]}), 'Reject out-of-scope assumptions');
check(!document.querySelector('.katex-error'), 'All initial proof formulas rendered by KaTeX');
check([...mainView.entries.values()].every(e => !e.hasBody || !e.body.hidden), 'All proof bodies are expanded by default');
check([...main.querySelectorAll('.remark')].every(remark => !remark.open), 'Remarks are collapsed by default');
check(mainView.entries.get('difference').heading.querySelector('.local-assumptions').textContent.includes('For admissible arguments'), 'Difference operators are introduced in the main proof before use');
check(!mainView.entries.get('linear').heading.querySelector('.local-assumptions'), 'Previously introduced definitions are not repeated');
check(mainView.entries.get('quadratic').heading.querySelector('.local-assumptions').textContent.includes('Put'), 'Common step is introduced in the main proof');
const narrow = document.createElement('div');
narrow.style.cssText = 'width:120px;position:absolute;visibility:hidden';
narrow.append(math('A long sentence whose words should wrap within the available space.'));
narrow.append(math('$$a+b+c+d+e+f+g+h+i+j+k+l+m+n+o+p=0$$'));
narrow.append(math('$\\text{averylongunbreakablemathematicalexpression}$'));
document.body.append(narrow);
const displayFormula = narrow.querySelector('.katex-display');
check(narrow.firstElementChild.scrollWidth === narrow.firstElementChild.clientWidth && narrow.firstElementChild.clientHeight > 40, 'Narrow prose wraps');
check(displayFormula.scrollWidth > displayFormula.clientWidth && getComputedStyle(displayFormula).overflowX === 'auto', 'Wide display formula scrolls horizontally');
check(narrow.lastElementChild.scrollWidth > narrow.lastElementChild.clientWidth && getComputedStyle(narrow.lastElementChild).overflowX === 'auto', 'Wide inline formula scrolls horizontally');
narrow.remove();
if (matchMedia('(max-width: 740px)').matches) {
  const panel = document.getElementById('context');
  const toggle = document.getElementById('toggle-context');
  check(getComputedStyle(panel).display === 'none', 'Narrow layout starts with full-width proof');
  toggle.click();
  check(getComputedStyle(panel).display !== 'none' && toggle.getAttribute('aria-expanded') === 'true', 'Reading context can be opened at narrow widths');
  toggle.click();
  check(getComputedStyle(panel).display === 'none', 'Reading context can be closed at narrow widths');
}
function dependencyLabels() {
  return [...sidebar.dependencies.querySelectorAll('.label')].map(label => label.textContent);
}
check(!dependencyLabels().includes('Common step') && !dependencyLabels().includes('Difference operators'), 'Theorem overview hides definitions reserved for later steps');
for (const id of ['setup', 'linear']) {
  mainView.entries.get(id).heading.click();
  const labels = dependencyLabels();
  check(labels.includes('Domain') && labels.includes('Auxiliary function') && !labels.includes('Common step') && !labels.includes('Difference operators'), `Relevant dependencies for ${id}`);
}
const difference = mainView.entries.get('difference');
difference.fold.click();
check(difference.body.hidden && difference.heading.querySelector('.katex'), 'Folded lemma retains rendered conclusion');
difference.fold.click();
check(!difference.body.hidden && activeId === 'difference', 'Expand in place and select');
check(dependencyLabels().includes('Difference operators') && !dependencyLabels().includes('Common step'), 'Difference operators appear when used');
mainView.entries.get('cancel').fold.click();
mainView.entries.get('cancel').fold.click();
check(!mainView.entries.get('cancel').body.hidden, 'Expand nested lemma');
mainView.entries.get('compose').heading.click();
check(activeId === 'compose' && sidebar.dependencies.querySelectorAll('button.inspect').length === 4, 'Direct dependencies follow deduction');
const compact = matchMedia('(max-width: 740px)').matches;
if (compact) document.getElementById('toggle-context').click();
contextPanel.style.maxHeight = '100px';
contextPanel.scrollTop = contextPanel.scrollHeight;
check(contextPanel.scrollTop > 0 && Math.abs(contextPanel.scrollHeight - contextPanel.clientHeight - contextPanel.scrollTop) <= 1, 'Sidebar scrolls all the way to its last dependency');
const previousContextTop = contextPanel.scrollTop;
const previousPageTop = window.scrollY;
dialog.style.maxHeight = '220px';
sidebar.dependencies.querySelector('button').click();
check(dialog.open && activeId === 'compose', 'Inspect prerequisite without changing main selection');
check(getComputedStyle(document.documentElement).overflowY === 'hidden', 'Main page scroll is locked during inspection');
check(getComputedStyle(inspected).overflowY === 'auto' && getComputedStyle(inspected).overscrollBehaviorY === 'contain', 'Inspection has its own scroll container');
inspected.scrollTop = inspected.scrollHeight;
check(inspected.scrollTop > 0 && window.scrollY === previousPageTop, 'Prerequisite scrolling keeps the main page in place');
document.getElementById('close-inspection').click();
check(!dialog.open && activeId === 'compose', 'Close inspection and preserve reading position');
check(getComputedStyle(document.documentElement).overflowY !== 'hidden' && window.scrollY === previousPageTop && contextPanel.scrollTop === previousContextTop, 'Closing inspection restores page and sidebar scrolling');
sidebar.dependencies.querySelector('button').click();
dialog.dispatchEvent(new Event('cancel', {cancelable:true}));
check(!dialog.open && getComputedStyle(document.documentElement).overflowY !== 'hidden', 'Escape restores page scrolling');
dialog.style.maxHeight = '';
contextPanel.style.maxHeight = '';
if (compact) document.getElementById('toggle-context').click();
const remark = difference.section.querySelector(':scope > .remark');
remark.open = true;
check(remark.open && !difference.body.hidden, 'Remarks have independent disclosure');
document.getElementById('expand').click();
check([...mainView.entries.values()].every(e => !e.hasBody || !e.body.hidden), 'Expand all proof bodies');
document.getElementById('collapse').click();
check([...mainView.entries.values()].every(e => e.node.id === proof.id || e.body.hidden), 'Collapse to overview');
check(!document.querySelector('.katex-error'), 'No formula-rendering errors after interaction');

async function selectFile(name, source) {
  const input = document.getElementById('proof-file');
  const transfer = new DataTransfer();
  transfer.items.add(new File([source], name));
  input.files = transfer.files;
  const status = document.getElementById('file-status');
  const finished = new Promise(resolve => {
    const observer = new MutationObserver(() => {
      if (status.textContent.startsWith('Opening ')) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(status, {childList: true});
  });
  input.dispatchEvent(new Event('change'));
  await finished;
}

async function checkFileLoading() {
  const sample = {id:'sample', title:'Selected proof', conclusion:'$1=1$', children:[{id:'step', title:'Step', conclusion:'A result', content:'Explanation'}]};
  await selectFile('sample.json', JSON.stringify(sample));
  check(mainView.root.id === 'sample' && activeId === 'sample' && sidebar.goal.querySelector('.katex'), 'Load JSON proof and reset reading context');
  check(!mainView.entries.get('step').body.hidden, 'Selected proof is expanded by default');
  document.getElementById('expand').click();
  check(!mainView.entries.get('step').body.hidden, 'Expand all operates on selected proof');
  document.getElementById('collapse').click();
  check(mainView.entries.get('step').body.hidden, 'Collapse all operates on selected proof');
  await selectFile('invalid.json', JSON.stringify({...sample, refs:['missing']}));
  check(mainView.root.id === 'sample' && document.getElementById('file-status').classList.contains('error'), 'Reject invalid file and retain previous proof');
  await selectFile('sample.js', 'const proof = {id:"js", title:"JavaScript proof", conclusion:String.raw`$\\frac{1}{2}$`};');
  check(mainView.root.id === 'js' && !document.querySelector('.katex-error'), 'Load JavaScript proof with raw LaTeX');
}
checkFileLoading();
