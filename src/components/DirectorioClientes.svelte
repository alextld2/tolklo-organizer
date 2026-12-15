<script lang="ts">
  import { onMount } from "svelte";
  import { busquedaGlobal } from "../stores/busqueda";
  import { FolderOpen, ArrowRight } from "lucide-svelte";

  export let clientes: Array<{
    nombre: string;
    totalTareas: number;
    totalDocumentos?: number;
  }> = [];
  export let workspace: string = "produccion";

  const abecedario = ["TODOS", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
  let letraSeleccionada = "TODOS";

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("search");
    if (q) {
      busquedaGlobal.set(q);
    }
  });

  function normalizar(str: string): string {
    return (str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  $: clientesFiltrados = clientes.filter((c) => {
    const query = normalizar($busquedaGlobal || "");
    const coincideBusqueda = !query || normalizar(c.nombre).includes(query);
    const inicialNorm = normalizar(c.nombre).charAt(0).toUpperCase();
    const coincideLetra =
      letraSeleccionada === "TODOS" || inicialNorm === letraSeleccionada;
    return coincideBusqueda && coincideLetra;
  });

  $: totalClientes = clientes.length;
</script>

<div class="w-full font-sans flex flex-col h-full space-y-5 text-foreground">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0">
    <div>
      <h1 class="text-3xl font-semibold tracking-tight text-foreground">
        Directorio de Clientes
      </h1>
      <p class="text-xs font-medium text-muted-foreground mt-0.5">
        Cartera de clientes, direcciones de entrega e historial de partes.
      </p>
    </div>

    <div class="flex items-center gap-3 bg-card border border-border px-5 py-2.5 rounded-2xl shadow-xs transition-colors self-start sm:self-auto">
      <div class="flex flex-col text-right">
        <span class="text-xs font-semibold text-foreground leading-none">
          {totalClientes.toString().padStart(2, "0")} CLIENTES
        </span>
        <span class="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest mt-1">
          Registrados
        </span>
      </div>
    </div>
  </div>

  <div class="flex flex-wrap items-center gap-1 bg-card border border-border p-1.5 rounded-xl shadow-xs transition-colors">
    {#each abecedario as letra}
      <button
        type="button"
        on:click={() => (letraSeleccionada = letra)}
        class="px-2.5 py-1 rounded-lg text-[11px] font-semibold tracking-wide transition-all cursor-pointer duration-150
               {letraSeleccionada === letra
          ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
          : 'text-muted-foreground hover:text-foreground hover:bg-accent'}"
      >
        {letra}
      </button>
    {/each}
  </div>

  <div class="space-y-2 flex-1 overflow-y-auto pr-1 pb-6">
    {#each clientesFiltrados as cliente (cliente.nombre)}
      <a
        href="/w/{workspace}/clients/{encodeURIComponent(cliente.nombre)}"
        class="bg-card text-card-foreground border border-border rounded-2xl p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 shadow-xs hover:shadow-sm hover:border-primary/30 transition-all group duration-200 no-underline"
      >
        <div class="flex items-center gap-4 flex-1 min-w-0">
          <div
            class="w-11 h-11 rounded-2xl flex items-center justify-center font-semibold text-base border border-primary/20 bg-primary/10 text-primary shadow-xs flex-shrink-0 transition-transform group-hover:scale-105 duration-200"
          >
            {cliente.nombre.charAt(0).toUpperCase()}
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
              {cliente.nombre}
            </h3>
            <p class="text-[10px] font-medium text-muted-foreground mt-0.5">
              {#if cliente.totalDocumentos && cliente.totalDocumentos > 0}
                {cliente.totalDocumentos} doc(s) comerciales · Ficha activa
              {:else}
                Ficha de cliente activa
              {/if}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-4 sm:gap-6 ml-auto">
          <div class="flex flex-col text-right sm:text-center">
            <span class="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest leading-none">
              Órdenes
            </span>
            <span class="text-sm font-semibold text-foreground mt-1 tabular-nums leading-none">
              {cliente.totalTareas.toString().padStart(2, "0")} partes
            </span>
          </div>

          <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3.5 py-2 bg-muted text-foreground rounded-xl group-hover:bg-primary group-hover:text-primary-foreground transition-all shadow-xs">
            <span>Ver Ficha</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </span>
        </div>
      </a>
    {:else}
      <div class="bg-card border border-dashed border-border rounded-2xl p-12 text-center text-muted-foreground shadow-xs transition-colors">
        <FolderOpen class="w-8 h-8 mx-auto mb-2 opacity-35" />
        <p class="text-xs font-semibold">
          No se encontraron clientes que coincidan con el filtro seleccionado.
        </p>
      </div>
    {/each}
  </div>
</div>
