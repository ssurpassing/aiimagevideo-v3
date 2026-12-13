import { runPlaybookHarvest } from '../src/lib/kb/harvester';

async function main() {
  console.log('🍌 Harvesting playbooks into PostgreSQL v3_kb_playbook...');
  const result = await runPlaybookHarvest({
    triggerType: 'cli_seed',
    maxAdd: 24,
    githubOnly: process.argv.includes('--github-only'),
  });
  for (const log of result.logs) {
    console.log(`[${log.time.slice(11, 19)}] ${log.message}`);
  }
  console.log(`\nDone! Published +${result.playbooksAdded} new playbooks.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
