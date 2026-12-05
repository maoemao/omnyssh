<script lang="ts">
  export let size = 24;
  export let color = 'var(--accent)'; // kept for API compatibility with callers
  export let title = 'OmnySSH';
  $: void color;
</script>

<img
  class="logo"
  src="/app-icon.png"
  alt={title}
  width={size}
  height={size}
  draggable="false"
  style="width:{size}px; height:{size}px;"
/>

<style>
  .logo {
    display: inline-block;
    flex-shrink: 0;
    object-fit: contain;
    user-select: none;
  }
</style>
