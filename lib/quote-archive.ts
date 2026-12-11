import { z } from 'zod'
import { calculateTotals } from '@/lib/calculations/totals'
import { buildQuoteHTML } from '@/lib/pdf/html-template'
import { generateQuotePDF } from '@/lib/pdf/generate-pdf'
import type { QuoteFormValues } from '@/types/quote'

const entrySchema = z.object({
  number: z.string().regex(/^[1-9]\d*$/),
  requestId: z.uuid(),
  clientName: z.string(),
  companyName: z.string(),
  date: z.string(),
  total: z.number(),
  pdfSha: z.string().regex(/^[a-f0-9]{40}$/),
})
const indexSchema = z.object({
  lastNumber: z.number().int().nonnegative(),
  quotes: z.array(entrySchema),
})

const indexPath = 'cotizaciones.json'
type Sha = { sha: string }
type Entry = z.infer<typeof entrySchema>

export class ArchiveError extends Error {}

async function openArchive() {
  const repo = process.env.QUOTE_GITHUB_REPOSITORY
  const token = process.env.QUOTE_GITHUB_TOKEN
  const branch = process.env.QUOTE_GITHUB_BRANCH || 'main'
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) {
    throw new ArchiveError('Falta configurar el repositorio privado de cotizaciones.')
  }

  const request = (path: string, method = 'GET', body?: unknown, accept = 'application/vnd.github+json') =>
    fetch(`https://api.github.com/repos/${repo}${path}`, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  async function json<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await request(path, method, body)
    if (!response.ok) throw new Error(`GitHub: ${method} ${path} (${response.status})`)
    return response.json()
  }

  const repository = await json<{ visibility: string }>('')
  if (repository.visibility !== 'private') {
    throw new ArchiveError('El repositorio de cotizaciones debe ser privado.')
  }

  const branchParam = encodeURIComponent(branch)
  const branchInfo = () => json<{ commit: Sha & { commit: { tree: Sha } } }>(`/branches/${branchParam}`)

  async function snapshot() {
    const { commit } = await branchInfo()
    const tree = commit.commit.tree.sha
    const response = await request(`/contents/${indexPath}?ref=${commit.sha}`, 'GET', undefined, 'application/vnd.github.raw+json')
    if (response.status === 404) {
      const root = await json<{ tree: { path: string }[] }>(`/git/trees/${tree}`)
      if (root.tree.some(file => file.path === 'pdf' || file.path === indexPath)) {
        throw new ArchiveError('El repositorio contiene cotizaciones, pero no se pudo leer su índice.')
      }
      return { head: commit.sha, tree, index: null }
    }
    if (!response.ok) throw new Error(`GitHub: lectura del historial (${response.status})`)
    return { head: commit.sha, tree, index: indexSchema.parse(await response.json()) }
  }

  return { request, json, branchInfo, branchParam, snapshot }
}

function startingNumber() {
  const value = process.env.QUOTE_INITIAL_LAST_NUMBER
  if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new ArchiveError('Configura el folio más alto ya emitido antes de guardar la primera cotización.')
  }
  return Number(value)
}

export async function saveQuote(draft: QuoteFormValues, requestId: string) {
  const archive = await openArchive()
  const total = calculateTotals(draft.items, draft.discount, draft.shipping).total
  if (!Number.isFinite(total)) throw new ArchiveError('Revisa las cantidades y los importes de la cotización.')

  for (let attempt = 0; attempt < 4; attempt++) {
    const { head, tree, index } = await archive.snapshot()
    const existing = index?.quotes.find(quote => quote.requestId === requestId)
    if (existing) return existing.number

    const next = (index?.lastNumber ?? startingNumber()) + 1
    if (!Number.isSafeInteger(next)) throw new ArchiveError('El consecutivo excedió el rango permitido.')
    const number = String(next)
    const pdf = await generateQuotePDF(buildQuoteHTML({ ...draft, number }))
    const { sha: pdfSha } = await archive.json<Sha>('/git/blobs', 'POST', {
      content: pdf.toString('base64'),
      encoding: 'base64',
    })
    const entry: Entry = {
      number, requestId, pdfSha, total,
      clientName: draft.clientName, companyName: draft.companyName, date: draft.date,
    }
    const newTree = await archive.json<Sha>('/git/trees', 'POST', {
      base_tree: tree,
      tree: [
        { path: `pdf/cotizacion-${number}.pdf`, mode: '100644', type: 'blob', sha: pdfSha },
        {
          path: indexPath,
          mode: '100644',
          type: 'blob',
          content: JSON.stringify({ lastNumber: next, quotes: [entry, ...(index?.quotes ?? [])] }),
        },
      ],
    })
    const commit = await archive.json<Sha>('/git/commits', 'POST', {
      message: `Guardar cotización ${number}`,
      tree: newTree.sha,
      parents: [head],
    })
    const updated = await archive.request(`/git/refs/heads/${archive.branchParam}`, 'PATCH', {
      sha: commit.sha,
      force: false,
    })
    if (updated.ok) return number
    if (![409, 422].includes(updated.status) || (await archive.branchInfo()).commit.sha === head) {
      throw new Error(`GitHub: actualización de la rama (${updated.status})`)
    }
  }

  throw new ArchiveError('Hubo varias cotizaciones simultáneas. Vuelve a intentar guardar.')
}

export async function listQuotes() {
  const archive = await openArchive()
  const { index } = await archive.snapshot()
  return index?.quotes ?? []
}

export async function getQuotePDF(number: string) {
  const archive = await openArchive()
  const { index } = await archive.snapshot()
  const quote = index?.quotes.find(entry => entry.number === number)
  if (!quote) return null
  const response = await archive.request(`/git/blobs/${quote.pdfSha}`, 'GET', undefined, 'application/vnd.github.raw+json')
  if (!response.ok) throw new Error(`GitHub: descarga del PDF (${response.status})`)
  return response.body
}
