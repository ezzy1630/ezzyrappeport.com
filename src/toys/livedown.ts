/**
 * The live Markdown editor on Downright's page: CodeMirror, with the source hidden on every line but the one
 * the caret is on. Adapted from Downright's own site (downright-website/src/editor/livedown.ts).
 * Loaded only on that page, and only once it's on screen.
 */
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Annotation, EditorState, type Range, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, keymap, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view';

class Checkbox extends WidgetType {
  readonly checked: boolean;
  constructor(checked: boolean) {
    super();
    this.checked = checked;
  }
  eq(o: Checkbox) {
    return o.checked === this.checked;
  }
  toDOM(view: EditorView) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dr-task';
    b.setAttribute('role', 'checkbox');
    b.setAttribute('aria-checked', String(this.checked));
    b.setAttribute('aria-label', this.checked ? 'Mark as not done' : 'Mark as done');
    b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M4.9 10 8.6 13.7 15.3 6.2"/></svg>';
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      const line = view.state.doc.lineAt(view.posAtDOM(b));
      const from = line.from + line.text.search(/\[[ xX]\]/);
      view.dispatch({ changes: { from, to: from + 3, insert: b.getAttribute('aria-checked') === 'true' ? '[ ]' : '[x]' }, userEvent: 'input' });
    });
    return b;
  }
  /** The same box, ticked or cleared: only this one gets to pop. */
  updateDOM(b: HTMLElement) {
    b.setAttribute('aria-checked', String(this.checked));
    b.setAttribute('aria-label', this.checked ? 'Mark as not done' : 'Mark as done');
    b.removeAttribute('data-pop');
    void b.offsetWidth;
    b.setAttribute('data-pop', '');
    return true;
  }
  ignoreEvent() {
    return true;
  }
}

const hide = Decoration.replace({});
const line = (cls: string) => Decoration.line({ class: cls });
const LINES = Object.fromEntries(['h1', 'h2', 'h3', 'list', 'quote', 'code', 'rule', 'blank'].map((n) => [n, line('dr-' + n)]));
const mark = (cls: string) => Decoration.mark({ class: cls });
const MARKS = Object.fromEntries(['strong', 'em', 'strike', 'code', 'link', 'done'].map((n) => [n, mark('dr-i-' + n)]));
/** [pattern, style, characters of syntax before and after the text]. Earlier ones win where they overlap. */
const INLINE: [RegExp, string, (m: RegExpMatchArray) => [number, number]][] = [
  [/`[^`]+`/g, 'code', () => [1, 1]],
  [/\*\*[^*]+\*\*/g, 'strong', () => [2, 2]],
  [/~~[^~]+~~/g, 'strike', () => [2, 2]],
  [/\[[^\]]+\]\([^)]+\)/g, 'link', (m) => [1, m[0].length - m[0].indexOf('](')]],
  [/(?<![*\w])\*[^*\s][^*]*\*(?!\w)/g, 'em', () => [1, 1]],
  [/(?<![_\w])_[^_\s][^_]*_(?!\w)/g, 'em', () => [1, 1]],
];

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  const out: Range<Decoration>[] = [];
  const caret = new Set<number>();
  if (view.hasFocus) for (const r of state.selection.ranges) for (let n = state.doc.lineAt(r.from).number; n <= state.doc.lineAt(r.to).number; n++) caret.add(n);
  let fence = false;
  for (let n = 1; n <= state.doc.lines; n++) {
    const { from, text, to } = state.doc.line(n);
    const here = caret.has(n);
    if (text.startsWith('```')) {
      fence = !fence;
      out.push(LINES.code.range(from));
      continue;
    }
    if (fence) {
      out.push(LINES.code.range(from));
      continue;
    }
    if (!text) {
      if (!here) out.push(LINES.blank.range(from));
      continue;
    }
    let start = from;
    const h = /^(#{1,3})\s+(?=\S)/.exec(text);
    const task = /^(\s*[-*] )\[([ xX])\] /.exec(text);
    const item = /^\s*[-*] /.exec(text);
    const quote = /^> ?/.exec(text);
    if (h) {
      out.push(LINES['h' + h[1].length].range(from));
      if (!here) out.push(hide.range(from, (start = from + h[0].length)));
    } else if (task) {
      out.push(LINES.list.range(from));
      const box = from + task[1].length, checked = task[2] !== ' ';
      if (!here) out.push(Decoration.replace({ widget: new Checkbox(checked) }).range(from, box + 3));
      start = box + 4;
      if (checked && to > start) out.push(MARKS.done.range(start, to));
    } else if (item) {
      out.push(LINES.list.range(from));
      if (!here) out.push(Decoration.replace({ widget: BULLET }).range(from + item[0].length - 2, from + item[0].length - 1));
    } else if (quote) {
      out.push(LINES.quote.range(from));
      if (!here) out.push(hide.range(from, from + quote[0].length));
    } else if (/^---+$/.test(text)) out.push(LINES.rule.range(from));
    const taken: [number, number][] = [];
    for (const [re, style, pad] of INLINE)
      for (const m of text.matchAll(re)) {
        const a = from + m.index!, b = a + m[0].length;
        if (a < start || taken.some(([x, y]) => a < y && x < b)) continue;
        taken.push([a, b]);
        const [l, r] = pad(m);
        out.push(MARKS[style].range(a + l, b - r));
        if (!here) out.push(hide.range(a, a + l), hide.range(b - r, b));
      }
  }
  return Decoration.set(out, true);
}
const BULLET = new (class extends WidgetType {
  toDOM() {
    const s = document.createElement('span');
    s.className = 'dr-bullet';
    s.textContent = '•';
    return s;
  }
})();

const live = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.selectionSet || u.focusChanged) this.decorations = decorate(u.view);
    }
  },
  { decorations: (p) => p.decorations },
);

/** ⌘B and ⌘I wrap the selection. */
const wrap = (s: string) => (view: EditorView) => {
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: [{ from, insert: s }, { from: to, insert: s }], selection: { anchor: from + s.length, head: to + s.length } });
  return true;
};

/** Lines something else wrote to the file while you read it. */
const changed = StateEffect.define<number>();
const settled = StateEffect.define<null>();
const CHANGED = Decoration.line({ class: 'dr-changed' });
const changes = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    set = set.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(settled)) set = Decoration.none;
      if (e.is(changed)) {
        const at = tr.state.doc.lineAt(e.value).from;
        let has = false;
        set.between(at, at, () => void (has = true));
        if (!has) set = set.update({ add: [CHANGED.range(at)] });
      }
    }
    return set;
  },
  provide: (f) => EditorView.decorations.from(f),
});
/** An edit that came from the other editor of the pair. */
const echo = Annotation.define<boolean>();

/**
 * The document and its source, side by side: two editors on one text, as Downright's two views are.
 * `onEdit` hears about every change, and whether a person made it.
 */
export function createPair(docHost: HTMLElement, srcHost: HTMLElement, onEdit: (text: string, byHand: boolean) => void) {
  const views: EditorView[] = [];
  const stateFor = (n: 0 | 1, doc: string) =>
    EditorState.create({
      doc,
      extensions: [
        history(),
        keymap.of([{ key: 'Mod-b', run: wrap('**') }, { key: 'Mod-i', run: wrap('*') }, ...historyKeymap, ...defaultKeymap]),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': n ? 'Markdown source' : 'Markdown document. Try it: type something.', spellcheck: 'false', autocapitalize: 'sentences' }),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged || u.transactions.some((t) => t.annotation(echo))) return;
          views[1 - n].dispatch({ changes: u.changes, annotations: echo.of(true) });
          onEdit(u.state.doc.toString(), u.transactions.some((t) => t.isUserEvent('input') || t.isUserEvent('delete')));
        }),
        changes,
        n ? [] : live,
      ],
    });
  views.push(new EditorView({ parent: docHost, state: stateFor(0, '') }), new EditorView({ parent: srcHost, state: stateFor(1, '') }));
  return {
    doc: views[0],
    src: views[1],
    load(text: string) {
      views.forEach((v, n) => v.setState(stateFor(n as 0 | 1, text)));
    },
    /** Write to the text from outside, and mark the line. */
    write(from: number, to: number, insert: string) {
      views[0].dispatch({ changes: { from, to, insert }, effects: changed.of(from), annotations: [] });
      views[1].dispatch({ effects: changed.of(from) });
    },
    settle() {
      views.forEach((v) => v.dispatch({ effects: settled.of(null) }));
    },
    /** Put the other view at the line this one is reading. */
    align(from: 0 | 1) {
      const a = views[from], b = views[1 - from];
      if (a.scrollDOM.scrollTop < 4) return void (b.scrollDOM.scrollTop = 0);
      const block = a.lineBlockAtHeight(a.scrollDOM.scrollTop - a.documentPadding.top);
      b.scrollDOM.scrollTop = b.lineBlockAt(block.from).top + b.documentPadding.top;
    },
  };
}
