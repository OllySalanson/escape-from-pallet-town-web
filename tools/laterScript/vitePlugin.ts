// Lists the files of the game's later script part in the built page
// (`src/game/assets/laterScript.ts`): every chunk the `import()` of
// `src/game/gameScenes.ts` needs that the first part has not already brought,
// with its size in bytes, as JSON in `<script type="application/json"
// id="later-script">`. The game fetches them by the boot's rules - asked again
// when one stalls or fails - and draws the wait for them as an honest bar.
//
// Only `vite build` has chunks; the dev server serves every module on its
// own, so there the page has no list and the game simply imports the part.
import type { Plugin } from 'vite';
import { LATER_SCRIPT_ELEMENT_ID } from '../../src/game/assets/laterScript';

/** The module whose `import()` is the later part. */
export const LATER_PART_MODULE = 'src/game/gameScenes.ts';

/** The parts of a built chunk the list is made from. */
export interface ListedChunk {
  readonly type: 'chunk';
  readonly fileName: string;
  readonly code: string;
  readonly isEntry: boolean;
  readonly isDynamicEntry: boolean;
  readonly facadeModuleId: string | null;
  readonly imports: readonly string[];
  readonly viteMetadata?: { readonly importedCss: ReadonlySet<string> };
}

/** The parts of a built asset the list reads. */
export interface ListedAsset {
  readonly type: 'asset';
  readonly fileName: string;
  readonly source: string | Uint8Array;
}

/**
 * `[path, bytes]` for each file the later part needs that the first does not
 * bring: the part's own chunk, the chunks it imports and their stylesheets.
 */
export function laterScriptList(bundle: Readonly<Record<string, ListedChunk | ListedAsset | { readonly type: string }>>): [string, number][] {
  const chunks = new Map<string, ListedChunk>();
  for (const output of Object.values(bundle)) {
    if (output.type === 'chunk') {
      const chunk = output as ListedChunk;
      chunks.set(chunk.fileName, chunk);
    }
  }
  const reach = (start: readonly ListedChunk[]): Set<string> => {
    const seen = new Set<string>();
    const queue = [...start];
    while (queue.length > 0) {
      const chunk = queue.shift() as ListedChunk;
      if (seen.has(chunk.fileName)) {
        continue;
      }
      seen.add(chunk.fileName);
      for (const css of chunk.viteMetadata?.importedCss ?? []) {
        seen.add(css);
      }
      for (const name of chunk.imports) {
        const imported = chunks.get(name);
        if (imported) {
          queue.push(imported);
        }
      }
    }
    return seen;
  };
  const part = [...chunks.values()].find(
    (chunk) => chunk.isDynamicEntry && (chunk.facadeModuleId ?? '').replaceAll('\\', '/').endsWith(LATER_PART_MODULE),
  );
  if (!part) {
    throw new Error(`no chunk is the later part (${LATER_PART_MODULE}): is it still imported with import()?`);
  }
  const first = reach([...chunks.values()].filter((chunk) => chunk.isEntry));
  const size = (name: string): number => {
    const output = bundle[name] as ListedChunk | ListedAsset | undefined;
    if (output?.type === 'chunk') {
      return Buffer.byteLength((output as ListedChunk).code);
    }
    if (output?.type === 'asset') {
      const source = (output as ListedAsset).source;
      return typeof source === 'string' ? Buffer.byteLength(source) : source.byteLength;
    }
    return 0;
  };
  return [...reach([part])]
    .filter((name) => !first.has(name))
    .map((name): [string, number] => [name, size(name)])
    .filter(([, bytes]) => bytes > 0);
}

/** The page's list with each size made the file's final one. */
export function withFinalSizes(html: string, bundle: Parameters<typeof laterScriptList>[0]): string {
  const start = `<script type="application/json" id="${LATER_SCRIPT_ELEMENT_ID}">`;
  const at = html.indexOf(start);
  if (at < 0) {
    return html;
  }
  const end = html.indexOf('</script>', at);
  const listed = JSON.parse(html.slice(at + start.length, end)) as [string, number][];
  const sized = laterScriptList(bundle);
  const final = listed.map(([path, bytes]): [string, number] => [path, sized.find(([name]) => name === path)?.[1] ?? bytes]);
  return `${html.slice(0, at + start.length)}${JSON.stringify(final)}${html.slice(end)}`;
}

export function laterScript(): Plugin {
  return {
    name: 'eptw-later-script',
    apply: 'build',
    // The page is written before Vite has finished with the chunks (it fills
    // in each import()'s list of files to preload afterwards), so the sizes
    // are put right once every chunk is final.
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type === 'asset' && output.fileName.endsWith('.html') && typeof output.source === 'string') {
            output.source = withFinalSizes(output.source, bundle as unknown as Parameters<typeof laterScriptList>[0]);
          }
        }
      },
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        if (!context.bundle) {
          return [];
        }
        return [
          {
            tag: 'script',
            attrs: { type: 'application/json', id: LATER_SCRIPT_ELEMENT_ID },
            children: JSON.stringify(laterScriptList(context.bundle)),
            injectTo: 'head',
          },
        ];
      },
    },
  };
}
