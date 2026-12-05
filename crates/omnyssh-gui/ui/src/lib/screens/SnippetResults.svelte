<script lang="ts">
  // Per-host snippet results (tech-gui.md §2.2), driven by the `snippetRun` store:
  // each target host shows pending → ok/failed with its output. Supports Markdown
  // rendering (including automatic conversion of CLI box tables like `pm2 status`)
  // and a Raw monospace fallback.
  import { StatusDot, Button, type Status } from '$lib/theme';
  import Modal from '$lib/components/Modal.svelte';
  import { snippetRun, clearRun, type SnippetResultEntry } from '$lib/stores/snippets';
  import { maskText } from '$lib/stores/streamer';
  import { renderSnippetMarkdown } from '$lib/utils/snippetMarkdown';

  let viewMode = $state<'markdown' | 'raw'>('markdown');
  let copiedHost = $state<string | null>(null);

  function dot(entry: SnippetResultEntry): Status {
    if (entry.pending) return 'unknown';
    return entry.ok ? 'ok' : 'crit';
  }

  function entryState(entry: SnippetResultEntry): string {
    if (entry.pending) return 'running';
    return entry.ok ? 'ok' : 'failed';
  }

  async function copyOutput(hostName: string, text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      copiedHost = hostName;
      setTimeout(() => {
        if (copiedHost === hostName) copiedHost = null;
      }, 1500);
    } catch {
      // Ignore clipboard failures on restricted environments
    }
  }
</script>

{#if $snippetRun && !$snippetRun.dismissed}
  {@const run = $snippetRun}
  <Modal label="Snippet results" maxWidth="max-w-4xl" onClose={clearRun}>
    <header class="flex items-center justify-between gap-3 border-b border-default px-5 py-3.5">
      <h2 class="min-w-0 truncate text-sm font-semibold">Results — “{run.snippetName}”</h2>
      <div
        class="inline-flex shrink-0 items-center rounded-lg border border-default bg-surface-inset p-0.5 text-xs"
        role="tablist"
        aria-label="Output format"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'markdown'}
          class="rounded-md px-2.5 py-1 font-medium transition {viewMode === 'markdown'
            ? 'bg-surface text-fg shadow-sm'
            : 'text-muted hover:text-fg'}"
          onclick={() => (viewMode = 'markdown')}
        >
          Markdown
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'raw'}
          class="rounded-md px-2.5 py-1 font-medium transition {viewMode === 'raw'
            ? 'bg-surface text-fg shadow-sm'
            : 'text-muted hover:text-fg'}"
          onclick={() => (viewMode = 'raw')}
        >
          Raw
        </button>
      </div>
    </header>

    <div class="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
      {#each run.entries as entry (entry.hostName)}
        {@const displayText = entry.ok ? entry.output : $maskText(entry.output)}
        <div class="overflow-hidden rounded-lg border border-default bg-surface">
          <div class="flex items-center gap-2.5 border-b border-default px-3.5 py-2">
            <StatusDot status={dot(entry)} label="{entry.hostName} {entryState(entry)}" />
            <span class="min-w-0 flex-1 truncate text-sm font-medium">{entry.hostName}</span>
            {#if !entry.pending && entry.output.trim()}
              <button
                type="button"
                class="rounded px-2 py-0.5 text-[11px] font-medium text-muted transition hover:bg-surface-inset hover:text-fg"
                onclick={() => copyOutput(entry.hostName, displayText)}
              >
                {copiedHost === entry.hostName ? 'Copied' : 'Copy'}
              </button>
            {/if}
            <span class="shrink-0 text-[11px] uppercase tracking-wider text-faint">{entryState(entry)}</span>
          </div>
          {#if entry.pending}
            <p class="px-3.5 py-2.5 text-xs text-faint">Running…</p>
          {:else if entry.output.trim()}
            {#if viewMode === 'markdown' && entry.ok}
              <div class="snippet-md max-h-[58vh] select-text overflow-auto px-4 py-3 text-xs">
                {@html renderSnippetMarkdown(displayText)}
              </div>
            {:else}
              <!-- Raw mode (and failed errors): preserve exact alignment with horizontal scroll -->
              <pre
                class="max-h-[58vh] select-text overflow-auto whitespace-pre px-3.5 pb-4 pt-2.5 font-mono text-xs leading-relaxed {entry.ok
                  ? 'text-muted'
                  : 'text-status-crit'}">{displayText}</pre>
            {/if}
          {:else}
            <p class="px-3.5 py-2.5 text-xs text-faint">(no output)</p>
          {/if}
        </div>
      {/each}
    </div>

    <footer class="flex justify-end border-t border-default px-5 py-3">
      <Button variant="secondary" onclick={clearRun}>Close</Button>
    </footer>
  </Modal>
{/if}

<style>
  .snippet-md {
    color: var(--text);
    line-height: 1.6;
  }

  .snippet-md :global(h1),
  .snippet-md :global(h2),
  .snippet-md :global(h3),
  .snippet-md :global(h4) {
    font-weight: 600;
    color: var(--text);
    margin: 0.75rem 0 0.4rem;
    line-height: 1.3;
  }
  .snippet-md :global(h1) { font-size: 1rem; }
  .snippet-md :global(h2) { font-size: 0.9rem; }
  .snippet-md :global(h3),
  .snippet-md :global(h4) { font-size: 0.8125rem; }

  .snippet-md :global(p) {
    margin: 0.4rem 0;
    color: var(--text-muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .snippet-md :global(p:first-child),
  .snippet-md :global(h1:first-child),
  .snippet-md :global(h2:first-child),
  .snippet-md :global(.md-table-wrap:first-child) {
    margin-top: 0;
  }

  .snippet-md :global(strong) {
    color: var(--text);
    font-weight: 600;
  }

  .snippet-md :global(a) {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .snippet-md :global(code) {
    background: var(--surface-inset);
    color: var(--text);
    padding: 0.1rem 0.35rem;
    border-radius: 0.25rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.75rem;
  }

  .snippet-md :global(pre) {
    background: var(--surface-inset);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.65rem 0.85rem 1rem;
    margin: 0.5rem 0;
    overflow-x: auto;
  }

  .snippet-md :global(pre code) {
    background: transparent;
    padding: 0;
    white-space: pre;
  }

  .snippet-md :global(ul),
  .snippet-md :global(ol) {
    margin: 0.4rem 0;
    padding-left: 1.25rem;
    color: var(--text-muted);
  }
  .snippet-md :global(ul) { list-style: disc; }
  .snippet-md :global(ol) { list-style: decimal; }
  .snippet-md :global(li) { margin: 0.15rem 0; }

  .snippet-md :global(blockquote) {
    border-left: 3px solid var(--border-strong);
    padding-left: 0.75rem;
    margin: 0.5rem 0;
    color: var(--text-muted);
  }

  .snippet-md :global(hr) {
    border: none;
    border-top: 1px solid var(--border);
    margin: 0.75rem 0;
  }

  .snippet-md :global(.md-table-wrap) {
    width: 100%;
    overflow-x: auto;
    margin: 0.5rem 0;
    padding-bottom: 12px;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
  }

  .snippet-md :global(.md-table-wrap::-webkit-scrollbar),
  .snippet-md :global(pre::-webkit-scrollbar) {
    height: 6px;
    width: 6px;
  }

  .snippet-md :global(.md-table-wrap::-webkit-scrollbar-thumb),
  .snippet-md :global(pre::-webkit-scrollbar-thumb) {
    background: var(--border-strong);
    border-radius: 9999px;
  }

  .snippet-md :global(.md-table-wrap::-webkit-scrollbar-track),
  .snippet-md :global(pre::-webkit-scrollbar-track) {
    background: transparent;
  }

  .snippet-md :global(table) {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.75rem;
    white-space: nowrap;
  }

  .snippet-md :global(thead) {
    background: var(--surface-inset);
  }

  .snippet-md :global(th) {
    text-align: left;
    font-weight: 600;
    color: var(--text);
    padding: 0.45rem 0.65rem;
    border-bottom: 1px solid var(--border);
  }

  .snippet-md :global(td) {
    padding: 0.4rem 0.65rem;
    color: var(--text-muted);
    border-bottom: 1px solid var(--border);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  .snippet-md :global(tbody tr:last-child td) {
    border-bottom: none;
  }

  .snippet-md :global(tbody tr:hover) {
    background: var(--surface-inset);
  }

  .snippet-md :global(.md-badge) {
    display: inline-block;
    padding: 0.05rem 0.45rem;
    border-radius: 9999px;
    font-size: 0.7rem;
    font-weight: 600;
    line-height: 1.4;
  }

  .snippet-md :global(.md-badge-ok) {
    color: var(--status-ok);
    background: color-mix(in srgb, var(--status-ok) 14%, transparent);
  }

  .snippet-md :global(.md-badge-warn) {
    color: var(--status-warn);
    background: color-mix(in srgb, var(--status-warn) 14%, transparent);
  }

  .snippet-md :global(.md-badge-crit) {
    color: var(--status-crit);
    background: color-mix(in srgb, var(--status-crit) 14%, transparent);
  }
</style>
