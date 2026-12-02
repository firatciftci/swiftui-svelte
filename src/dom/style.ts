export const documentCss = `:root {
  color-scheme: light dark;
  --sn-background: #ffffff;
  --sn-grouped: #f2f2f7;
  --sn-secondary-grouped: #ffffff;
  --sn-label: #000000;
  --sn-secondary-label: rgb(60 60 67 / 0.6);
  --sn-separator: rgb(60 60 67 / 0.29);
  --sn-fill: rgb(120 120 128 / 0.12);
  --sn-tint: #007aff;
  --sn-destructive: #ff3b30;
}
@media (prefers-color-scheme: dark) {
  :root {
    --sn-background: #000000;
    --sn-grouped: #000000;
    --sn-secondary-grouped: #1c1c1e;
    --sn-label: #ffffff;
    --sn-secondary-label: rgb(235 235 245 / 0.6);
    --sn-separator: rgb(84 84 88 / 0.65);
    --sn-fill: rgb(120 120 128 / 0.36);
    --sn-tint: #0a84ff;
    --sn-destructive: #ff453a;
  }
}
html, body { block-size: 100%; }
body {
  margin: 0;
  background: var(--sn-grouped);
  color: var(--sn-label);
  font: 1rem/1.35 system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}
dialog[presentation] {
  margin: 0;
  padding: 0;
  border: 0;
  overflow: auto;
  background: var(--sn-secondary-grouped);
  color: var(--sn-label);
}
dialog[presentation="sheet"] {
  inset: auto 0 0 0;
  inline-size: min(100%, 40rem);
  max-block-size: 90dvh;
  border-radius: 1rem 1rem 0 0;
  margin-inline: auto;
}
dialog[presentation="full-screen"] {
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  max-inline-size: none;
  max-block-size: none;
}
dialog[role="alertdialog"] {
  inline-size: min(17rem, calc(100% - 2rem));
  border-radius: 0.875rem;
  text-align: center;
}
dialog[presentation]::backdrop { background: rgb(0 0 0 / 0.4); }
`;
