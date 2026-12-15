<script lang="ts">
  import { onMount } from 'svelte';
  import { Sun, Moon } from 'lucide-svelte';

  let temaActual = $state<'claro' | 'oscuro'>('claro');

  onMount(() => {
    const syncTema = () => {
      temaActual = document.documentElement.classList.contains('dark') ? 'oscuro' : 'claro';
    };
    syncTema();
    document.addEventListener('astro:after-swap', syncTema);
    return () => document.removeEventListener('astro:after-swap', syncTema);
  });

  function alternarTema() {
    const nuevoTema = temaActual === 'oscuro' ? 'claro' : 'oscuro';
    temaActual = nuevoTema;
    if (nuevoTema === 'oscuro') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }
</script>

<button
  type="button"
  onclick={alternarTema}
  title={temaActual === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
  class="w-full flex items-center justify-between gap-3 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-all outline-none cursor-pointer select-none"
>
  <span class="flex items-center gap-3">
    {#if temaActual === 'oscuro'}
      <Moon size={16} strokeWidth={2} class="text-primary" />
      <span>Modo oscuro</span>
    {:else}
      <Sun size={16} strokeWidth={2} />
      <span>Modo claro</span>
    {/if}
  </span>
  <span class="text-[10px] px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-semibold">
    {temaActual === 'oscuro' ? 'ON' : 'OFF'}
  </span>
</button>
