'use strict';
/** C1 concurrency probe: one process = one HTTP claim attempt. Prints a single JSON line. */
const [base, taskId, agentId, requestId] = process.argv.slice(2);
(async () => {
  try {
    const r = await fetch(base + '/api/tasks/' + taskId + '/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Request-Id': requestId },
      body: JSON.stringify({ agent_id: agentId }),
    });
    console.log(JSON.stringify(await r.json()));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
  }
})();
