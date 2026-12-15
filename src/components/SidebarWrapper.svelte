<script lang="ts">
  import { onMount } from "svelte";
  import { sidebarOpen, mobileSidebarOpen } from "../stores/sidebar";

  onMount(() => {
    const closeMobile = () => mobileSidebarOpen.set(false);
    document.addEventListener("astro:after-swap", closeMobile);
    return () => document.removeEventListener("astro:after-swap", closeMobile);
  });
</script>

{#if $mobileSidebarOpen}
  <button
    type="button"
    aria-label="Cerrar menú lateral"
    class="fixed inset-0 z-[255] bg-background/80 backdrop-blur-xs border-none cursor-default lg:hidden"
    on:click={() => mobileSidebarOpen.set(false)}
  ></button>
{/if}

<aside
  class="h-full flex-shrink-0 transition-all duration-300 ease-in-out overflow-y-auto lg:overflow-hidden
    {$mobileSidebarOpen
      ? 'fixed inset-y-0 left-0 z-[260] w-68 bg-background border-r border-border shadow-2xl p-2 block lg:static lg:bg-transparent lg:border-none lg:shadow-none lg:p-0'
      : 'hidden lg:block'}
    {$sidebarOpen ? 'lg:w-64 lg:opacity-100 lg:pr-1.5' : 'lg:w-0 lg:opacity-0 lg:pr-0 lg:pointer-events-none'}"
>
  <slot />
</aside>
