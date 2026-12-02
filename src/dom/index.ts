import type { Component } from "svelte";
import { mount } from "svelte";
import {
  SnEmpty,
  SnIcon,
  SnLabel,
  SnMenu,
  SnSearch,
  SnToolbar,
} from "./controls.ts";
import { SnList, SnSection } from "./list.ts";
import { presentDialogs } from "./presentation.ts";
import { SnScreen, SnStack } from "./stack.ts";
import { documentCss } from "./style.ts";
import { SnTab, SnTabs } from "./tabs.ts";

const elements = {
  "sn-empty": SnEmpty,
  "sn-icon": SnIcon,
  "sn-label": SnLabel,
  "sn-list": SnList,
  "sn-menu": SnMenu,
  "sn-screen": SnScreen,
  "sn-search": SnSearch,
  "sn-section": SnSection,
  "sn-stack": SnStack,
  "sn-tab": SnTab,
  "sn-tabs": SnTabs,
  "sn-toolbar": SnToolbar,
} as const;

function defineElements(): void {
  for (const [name, element] of Object.entries(elements))
    if (customElements.get(name) == null) customElements.define(name, element);
}

export function mountApp(app: Component<never>): void {
  defineElements();
  const style = document.createElement("style");
  style.textContent = documentCss;
  document.head.append(style);
  presentDialogs();
  mount(app as Component<Record<string, never>>, { target: document.body });
}
