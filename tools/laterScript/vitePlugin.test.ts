import { describe, expect, it } from 'vitest';
import { LATER_PART_MODULE, laterScriptList, withLaterScriptList, type ListedChunk } from './vitePlugin';

const chunk = (fileName: string, code: string, extra: Partial<ListedChunk> = {}): ListedChunk => ({
  type: 'chunk',
  fileName,
  code,
  isEntry: false,
  isDynamicEntry: false,
  facadeModuleId: null,
  imports: [],
  ...extra,
});

describe('the build lists the later script part in the page', () => {
  it('names every file the part needs that the first part has not brought, with its size', () => {
    const bundle = {
      'assets/index-1.js': chunk('assets/index-1.js', 'first', { isEntry: true, imports: ['assets/shared-2.js'] }),
      'assets/shared-2.js': chunk('assets/shared-2.js', 'shared'),
      'assets/gameScenes-3.js': chunk('assets/gameScenes-3.js', 'scenes!', {
        isDynamicEntry: true,
        facadeModuleId: `/home/someone/game/${LATER_PART_MODULE}`,
        imports: ['assets/index-1.js', 'assets/shared-2.js', 'assets/later-4.js'],
        viteMetadata: { importedCss: new Set(['assets/later-5.css']) },
      }),
      'assets/later-4.js': chunk('assets/later-4.js', 'later £', { imports: ['assets/index-1.js'] }),
      'assets/later-5.css': { type: 'asset' as const, fileName: 'assets/later-5.css', source: 'a{}' },
      // Fetched by its own import() when something asks: not the part's.
      'assets/supabase-6.js': chunk('assets/supabase-6.js', 'supabase', { isDynamicEntry: true }),
    };
    expect(laterScriptList(bundle)).toEqual([
      ['assets/gameScenes-3.js', 7],
      ['assets/later-5.css', 3],
      // Bytes, not characters: the size the download is measured against.
      ['assets/later-4.js', 8],
    ]);
  });

  it('fails the build when the part is gone, rather than shipping a page that waits for nothing', () => {
    expect(() => laterScriptList({ 'assets/index-1.js': chunk('assets/index-1.js', 'all', { isEntry: true }) })).toThrow(/later part/);
  });

  it('writes the list into the head, with the final sizes, as data nothing can close early', () => {
    const bundle = {
      'assets/index-1.js': chunk('assets/index-1.js', 'first', { isEntry: true }),
      'assets/gameScenes-3.js': chunk('assets/gameScenes-3.js', 'scenes with their preload list', {
        isDynamicEntry: true,
        facadeModuleId: LATER_PART_MODULE,
        imports: ['assets/later</script>-4.js'],
      }),
      'assets/later</script>-4.js': chunk('assets/later</script>-4.js', 'odd'),
    };
    const page = withLaterScriptList('<html><head><title>x</title></head><body></body></html>', bundle);
    expect(page).toBe(
      '<html><head><title>x</title>  <script type="application/json" id="later-script">' +
        '[["assets/gameScenes-3.js",30],["assets/later\\u003c/script>-4.js",3]]</script>\n  </head><body></body></html>',
    );
    // The page reads back what was written.
    const text = /<script type="application\/json" id="later-script">(.*?)<\/script>/.exec(page)?.[1] ?? '';
    expect(JSON.parse(text)).toEqual([['assets/gameScenes-3.js', 30], ['assets/later</script>-4.js', 3]]);
    expect(() => withLaterScriptList('<body></body>', bundle)).toThrow(/head/);
  });
});
