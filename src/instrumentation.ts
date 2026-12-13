export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.V3_MAINTENANCE === '1') {
    const { startMaintenance } = await import('./lib/maintenance');
    startMaintenance();
  }
}
