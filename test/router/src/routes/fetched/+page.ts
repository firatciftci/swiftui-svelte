let runs = 0;

export const load = async ({
  fetch,
}: {
  fetch: typeof globalThis.fetch;
}): Promise<{ run: number; count: string }> => {
  runs += 1;
  const run = runs;
  const response = await fetch("https://api.example.com/count?page=1");
  return { run, count: await response.text() };
};
