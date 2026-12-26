// Keeps the original PDFs, so a card can open the exact page it came from.
// With accounts they go in a private Supabase folder. Without, they stay in this browser.
import { openPdf } from './pdf.js'
import { supabase } from './supabase.js'

const BUCKET = 'materials'
const open = new Map()

function database() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('reteach-files', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('pdf')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function local(mode, work) {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('pdf', mode)
      const req = work(tx.objectStore('pdf'))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}
async function userFolder() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Please log in again.')
  return data.session.user.id
}

// Kept on this device first, so nothing is lost if the tab closes during a slow upload.
// Returns "saved", or "device" when it could not be put in the student's account.
export async function savePdf(id, file) {
  const here = await local('readwrite', (s) => s.put(file, id)).then(() => true, (err) => { console.error(err); return false })
  if (!supabase) { if (here) return 'saved'; throw new Error('no space on this device') }
  const { error } = await supabase.storage.from(BUCKET).upload(`${await userFolder()}/${id}.pdf`, file, { contentType: 'application/pdf', upsert: true })
  if (error) {
    console.error(error)
    if (here) return 'device'
    throw error
  }
  if (here) await local('readwrite', (s) => s.delete(id)).catch(console.error)
  return 'saved'
}

export async function getFile(id) {
  const here = await local('readonly', (s) => s.get(id)).catch(() => null)
  if (here) return here
  if (!supabase) throw new Error('missing file')
  const { data, error } = await supabase.storage.from(BUCKET).download(`${await userFolder()}/${id}.pdf`)
  if (error) throw error
  return data
}
const loadPdf = async (id) => openPdf(new Uint8Array(await (await getFile(id)).arrayBuffer()))

// Keeps the last two PDFs open, so moving between cards is quick.
export function getPdf(id) {
  if (!open.has(id)) {
    const doc = loadPdf(id)
    doc.catch(() => open.delete(id))
    open.set(id, doc)
    if (open.size > 2) closeFile(open.keys().next().value)
  }
  return open.get(id)
}
function closeFile(id) {
  open.get(id)?.then((doc) => doc.loadingTask.destroy(), () => {})
  open.delete(id)
}
// At log out nothing may stay behind on a shared computer.
export async function clearDevice() {
  ;[...open.keys()].forEach(closeFile)
  await local('readwrite', (s) => s.clear())
}

export async function removePdfs(ids) {
  ids.forEach(closeFile)
  if (!ids.length) return
  await Promise.all(ids.map((id) => local('readwrite', (s) => s.delete(id))))
  if (!supabase) return
  const folder = await userFolder()
  const { error } = await supabase.storage.from(BUCKET).remove(ids.map((id) => `${folder}/${id}.pdf`))
  if (error) throw error
}

export async function removeAllPdfs() {
  await clearDevice()
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  if (!data.session) return
  const folder = data.session.user.id
  for (;;) {
    const { data: files, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 100 })
    if (error) throw error
    if (!files.length) return
    const { data: gone, error: failed } = await supabase.storage.from(BUCKET).remove(files.map((f) => `${folder}/${f.name}`))
    if (failed || !gone.length) throw failed ?? new Error('files were not removed')
  }
}
