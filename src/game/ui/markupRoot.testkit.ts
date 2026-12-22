/**
 * What a screen's markup would be on a page, for a suite that has none: the
 * tests run in node, and a screen that draws itself with `innerHTML` and then
 * asks for its own controls back can be driven through this. It reads tags and
 * attributes and nothing else: no layout, no focus rules, no text entities.
 */
const VOID = new Set(['img', 'input', 'br', 'hr', 'path']);

interface Simple {
  readonly tag?: string;
  readonly classes: readonly string[];
  readonly attributes: readonly { readonly name: string; readonly how?: string; readonly value?: string }[];
}

function simple(selector: string): Simple {
  const last = selector.trim().split(/\s+(?![^[]*\])|\s*>\s*/).pop() ?? '';
  return {
    tag: /^[a-z][\w-]*/i.exec(last)?.[0],
    classes: [...last.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map(([, name]) => name),
    attributes: [...last.matchAll(/\[([\w-]+)(?:([\^$*]?=)"([^"]*)")?\]/g)].map(([, name, how, value]) => ({ name, how, value })),
  };
}

export class MarkupElement {
  public readonly dataset: Record<string, string | undefined> = {};
  public readonly style: { cssText: string } = { cssText: '' };
  public readonly children: MarkupElement[] = [];
  public innerHTML = '';
  public hidden = false;
  public onclick: (() => void) | undefined;
  public readonly tag: string;
  public readonly attributes: ReadonlyMap<string, string>;
  public readonly parent: MarkupElement | undefined;
  private readonly classes: Set<string>;
  private readonly heard = new Map<string, ((event: unknown) => void)[]>();

  public readonly classList = {
    add: (...names: string[]): void => names.forEach((name) => this.classes.add(name)),
    remove: (...names: string[]): void => names.forEach((name) => this.classes.delete(name)),
    contains: (name: string): boolean => this.classes.has(name),
    toggle: (name: string, on = !this.classes.has(name)): boolean => {
      if (on) this.classes.add(name);
      else this.classes.delete(name);
      return on;
    },
  };

  public constructor(tag: string, attributes: ReadonlyMap<string, string>, parent?: MarkupElement) {
    this.tag = tag;
    this.attributes = attributes;
    this.parent = parent;
    this.classes = new Set((attributes.get('class') ?? '').split(/\s+/).filter(Boolean));
    this.hidden = attributes.has('hidden');
    for (const [name, value] of attributes) {
      if (name.startsWith('data-')) {
        this.dataset[name.slice(5).replace(/-([a-z])/g, (_all, letter: string) => letter.toUpperCase())] = value;
      }
    }
  }

  public matches(selector: string): boolean {
    return selector.split(',').some((each) => {
      const { tag, classes, attributes } = simple(each);
      return (
        (tag !== undefined || classes.length > 0 || attributes.length > 0) &&
        (tag === undefined || tag === this.tag) &&
        classes.every((name) => this.classes.has(name)) &&
        attributes.every(({ name, how, value }) => {
          const has = this.attributes.get(name);
          return has !== undefined && (how === undefined || (how === '=' ? has === value : how === '^=' ? has.startsWith(value ?? '') : has.includes(value ?? '')));
        })
      );
    });
  }

  public closest(selector: string): MarkupElement | null {
    return this.matches(selector) ? this : (this.parent?.closest(selector) ?? null);
  }

  public addEventListener(kind: string, hears: (event: unknown) => void): void {
    this.heard.set(kind, [...(this.heard.get(kind) ?? []), hears]);
  }

  /** What this element was told to do about it. */
  public fire(kind: string, event: Record<string, unknown> = {}): void {
    const told = { target: this, preventDefault: () => undefined, stopPropagation: () => undefined, ...event };
    this.heard.get(kind)?.forEach((hears) => hears(told));
  }

  public setAttribute(name: string, value: string): void {
    (this.attributes as Map<string, string>).set(name, value);
  }

  public insertAdjacentHTML(_where: string, markup: string): void {
    this.innerHTML += markup;
    this.root?.added(markup);
  }

  public remove(): void {
    this.root?.taken(this);
  }

  public focus(): void {}

  /** The root it was read out of. */
  public root: MarkupRoot | undefined;
}

/** A screen's root: its markup, and every element in it as it stands. */
export class MarkupRoot {
  private markup = '';
  private elements: MarkupElement[] = [];
  private gone = '';

  public get innerHTML(): string {
    return this.markup + this.gone;
  }

  public set innerHTML(markup: string) {
    this.markup = markup;
    this.gone = '';
    this.elements = this.read(markup);
  }

  public readonly classList = { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false };

  public addEventListener(): void {}

  public setAttribute(): void {}

  public contains(): boolean {
    return true;
  }

  public querySelector(selector: string): MarkupElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  public querySelectorAll(selector: string): MarkupElement[] {
    return this.elements.filter((element) => element.matches(selector));
  }

  /** Something put into the page after it was drawn. */
  public added(markup: string): void {
    this.gone += markup;
    this.elements = [...this.elements, ...this.read(markup)];
  }

  /** An element, and all that is in it, taken off the page. */
  public taken(element: MarkupElement): void {
    const inIt = (each: MarkupElement | undefined): boolean => each !== undefined && (each === element || inIt(each.parent));
    this.elements = this.elements.filter((each) => !inIt(each));
    this.gone = '';
  }

  private read(markup: string): MarkupElement[] {
    const found: MarkupElement[] = [];
    const open: MarkupElement[] = [];
    for (const [, shut, tag, inside, alone] of markup.matchAll(/<(\/?)([a-z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>/gi)) {
      if (shut) {
        while (open.length > 0 && open.pop()!.tag !== tag);
        continue;
      }
      const attributes = new Map([...inside.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name, value ?? ''] as const));
      const element = new MarkupElement(tag, attributes, open[open.length - 1]);
      element.root = this;
      found.push(element);
      if (!alone && !VOID.has(tag)) {
        open.push(element);
      }
    }
    return found;
  }
}
