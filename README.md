# Interactive mathematical proof reader

Open `index.html` directly in a browser. The app runs locally and uses bundled KaTeX, so it needs no server, build step, package installation, or internet connection.

Click **Open proof…** to select a local annotated `.js` or `.json` proof file. JavaScript files use the same `const proof = {...};` structure as the included `proof.js`. JSON files contain the proof object directly, using JSON syntax (including escaped LaTeX backslashes). The selected proof replaces the example in the reader, and its filename appears above the proof. Invalid files show an error while keeping the previous proof available.

Proof steps open fully by default, with remarks folded. Click a disclosure arrow to fold or expand a proof in place. A folded node retains its statement. Click or keyboard-focus a statement to make it active. Scrolling also updates the left sidebar. Inspect a prerequisite in its overlay and close it to return to the original position. Remarks have their own disclosure controls.

Scroll the reading context independently to see all dependencies. When inspecting a prerequisite, scroll inside its dialog. The main proof stays at its current reading position until the dialog closes. On narrow screens, the proof uses the full reading width. Open the **Reading context** button to view the sidebar. Long formulas scroll horizontally within their text area.

## Annotating a proof

Create a proof file or edit `proof.js`. Each node is an object with `id`, `title`, `conclusion`, optional `content`, `assumptions`, `children`, `refs`, and `remarks`. Use `$...$` for inline LaTeX and `$$...$$` for display LaTeX. `String.raw` preserves backslashes in JavaScript strings.

- `children` determines containment and reading order.
- `refs` identifies direct prerequisite nodes or assumptions by ID. References to results must point to an earlier completed node outside the referencing node's subtree.
- Assumptions are scoped to their owning node and its descendants. A referenced lemma's own assumptions are displayed with its conclusion. Any exported conclusion must state its quantifiers and conditions.
- Mark an assumption as `definition: true` to introduce its text at the first citing step in the proof. The text should introduce the definition in a complete sentence. The reader lists scoped assumptions, cited definitions and prerequisite results together under Dependencies. The reader aggregates external references from descendants for folded parent sections.
- `remarks` is an array of optional explanatory strings.

The included fixed-parameter functional equation proof demonstrates nested operator arguments, cross-branch references, residue-class polynomials and coefficient comparison.

The bundled KaTeX 0.16.47 library and fonts come from the installed VS Code markdown-math extension. See `vendor/katex/LICENSE.txt`.

## Test

Open `tests/browser.html` to run the model and interaction checks in a real browser. The test page reports each check above the proof.
