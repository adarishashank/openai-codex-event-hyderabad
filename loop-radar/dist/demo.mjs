const make = (id, minute, command, exitCode, output, durationMs, extra = {}) => ({ id, timestamp: `2026-11-29T08:${String(minute).padStart(2, '0')}:00Z`, command, exitCode, output, durationMs, cwd: '/workspace/checkout', ...extra });
export const DEMO = {
  format: 'loop-radar/v1', repo: 'demo / storefront',
  sessions: [
    { id: 'demo-checkout', title: 'Checkout validation', agent: 'Codex', source: 'Synthetic demo · checkout.jsonl', events: [
      make('c1', 1, 'npm test -- checkout', 1, 'FAIL tests/checkout.test.ts\nError: Expected total 49.00, received 54.00\n1 failed, 8 passed', 18400),
      make('c2', 2, 'cat src/checkout.ts', 0, 'Checkout source inspected.', 90),
      make('c3', 3, 'npm test -- checkout', 1, 'FAIL tests/checkout.test.ts\nError: Expected total 49.00, received 54.00\n1 failed, 8 passed', 18100),
      make('c4', 4, 'npm test -- checkout', 1, 'FAIL tests/checkout.test.ts\nError: Expected total 49.00, received 54.00\n1 failed, 8 passed', 17900),
      make('c5', 5, 'git diff --stat', 0, 'src/checkout.ts | 4 ++--', 80),
      make('c6', 6, 'npm test -- checkout', 1, 'FAIL tests/checkout.test.ts\nError: Expected total 49.00, received 54.00\n1 failed, 8 passed', 18200),
      make('c7', 9, 'npm test -- checkout', 0, 'PASS tests/checkout.test.ts\n9 tests passed', 17600),
      make('c8', 10, 'git diff --check', 0, '', 80),
    ] },
    { id: 'demo-preview', title: 'Preview environment', agent: 'Claude Code', source: 'Synthetic demo · preview.jsonl', events: [
      make('p1', 11, 'npm run dev -- --port 3000', 1, 'Error: listen EADDRINUSE: address already in use 127.0.0.1:3000\nServer could not start.', 1100),
      make('p2', 12, 'npm run dev -- --port 3000', 1, 'Error: listen EADDRINUSE: address already in use 127.0.0.1:3000\nServer could not start.', 1000),
      make('p3', 13, 'npm run dev -- --port 3000', 1, 'Error: listen EADDRINUSE: address already in use 127.0.0.1:3000\nServer could not start.', 1200),
      make('p4', 14, 'git status --short', 0, ' M src/checkout.ts', 70),
    ] },
    { id: 'demo-deps', title: 'Dependency setup', agent: 'Codex', source: 'Synthetic demo · dependencies.jsonl', events: [
      make('d1', 15, 'npm run build', 1, "Error: Cannot find module 'zod'\nImport trace: src/schema.ts", 7600),
      make('d2', 16, 'npm run build', 1, "Error: Cannot find module 'zod'\nImport trace: src/schema.ts", 7100),
      make('d3', 17, 'npm install', 0, 'Dependencies installed.', 2600),
      make('d4', 18, 'npm run build', 0, 'Build completed successfully.', 7900),
      make('d5', 19, 'git diff --check', 0, '', 60),
    ] },
  ],
};
