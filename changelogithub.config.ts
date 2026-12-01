const config: { types: Record<string, { title: string }> } = {
  types: {
    feat: { title: "🚀 Features" },
    fix: { title: "🐞 Bug Fixes" },
    perf: { title: "⚡ Performance" },
    refactor: { title: "🔧 Refactors" },
    docs: { title: "📝 Documentation" },
    style: { title: "🎨 Code Style" },
    test: { title: "🧪 Tests" },
    build: { title: "📦 Build" },
    ci: { title: "🤖 Continuous Integration" },
    chore: { title: "🧹 Chores" },
    revert: { title: "⏪ Reverts" },
  },
};

export default config;
