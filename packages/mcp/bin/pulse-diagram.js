#!/usr/bin/env node
import { runCli } from '../dist/cli/cli.js';

const teardown = await runCli({ argv: process.argv.slice(2) });

if (teardown !== undefined) {
  const shutdown = async () => {
    try {
      await teardown();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
