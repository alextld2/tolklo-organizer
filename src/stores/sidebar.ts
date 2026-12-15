import { writable } from 'svelte/store';

const initialOpen = typeof window !== 'undefined'
  ? localStorage.getItem('sidebar-open') !== 'false'
  : true;

export const sidebarOpen = writable<boolean>(initialOpen);
export const mobileSidebarOpen = writable<boolean>(false);

if (typeof window !== 'undefined') {
  sidebarOpen.subscribe((isOpen) => {
    localStorage.setItem('sidebar-open', String(isOpen));
  });
}
