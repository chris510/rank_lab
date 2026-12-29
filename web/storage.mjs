// Browser-only build. IndexedDB serializes head checks and writes across tabs.
// Desktop uses the Go journal. Never silently fall back after a server error.
export const browserOnly = document.querySelector('meta[name="storage"]')?.content === 'browser';

export async function browserJournal(method, data) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('ranklab-journal', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('sessions');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error('Allow browser storage to use this journal.'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('sessions', method === 'GET' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('sessions');
      const req = store.get('history');
      let result, error;
      req.onsuccess = () => {
        const rows = req.result || [];
        if (method === 'GET') { result = rows; return; }
        const head = rows[0]?.ID || '';
        if (method === 'DELETE' && data.Head === head) { store.clear(); return; }
        if (method === 'POST') {
          const prior = rows.find(row => row.ID === data.ID);
          if (prior && Object.keys(data).every(k => JSON.stringify(data[k]) === JSON.stringify(prior[k]))) return;
          if (!prior && data.Previous === head) {
            store.put([{...data, SavedAt: new Date().toISOString()}, ...rows], 'history');
            return;
          }
        }
        error = 'Journal changed in another tab. Reload before saving.';
        tx.abort();
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error(error || 'Could not access the journal. Check browser storage.'));
    });
  } finally { db.close(); }
}
