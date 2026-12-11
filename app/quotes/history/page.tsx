import Link from 'next/link'
import { ArchiveError, listQuotes } from '@/lib/quote-archive'
import { mxn } from '@/lib/utils/currency'
import { formatDateMX } from '@/lib/utils/date'

export const dynamic = 'force-dynamic'

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export default async function QuoteHistoryPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q : ''
  const search = normalize(query)
  let quotes: Awaited<ReturnType<typeof listQuotes>> = []
  let errorMessage = ''

  try {
    quotes = await listQuotes()
  } catch (error) {
    if (!(error instanceof ArchiveError)) console.error('Error al consultar las cotizaciones', error)
    errorMessage = error instanceof ArchiveError ? error.message : 'No se pudo cargar el historial. Vuelve a intentarlo.'
  }

  const matches = quotes.filter(quote =>
    [quote.number, quote.clientName, quote.companyName].some(value => normalize(value).includes(search)),
  )

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-blue-900">Historial de cotizaciones</h1>
        <Link href="/quotes/new" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">
          Nueva cotización
        </Link>
      </div>
      <form className="mb-4 flex flex-wrap gap-2" action="/quotes/history">
        <input name="q" type="search" defaultValue={query} aria-label="Buscar por folio, cliente o empresa"
          placeholder="Folio, cliente o empresa" className="min-w-48 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
        <button className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-800">Buscar</button>
        {query && <Link href="/quotes/history" className="px-2 py-2 text-sm text-blue-800 underline">Limpiar</Link>}
      </form>
      {errorMessage ? (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{errorMessage}</p>
      ) : matches.length === 0 ? (
        <p className="rounded-lg bg-gray-100 p-4 text-sm text-gray-700">
          {query ? 'No se encontraron cotizaciones con esa búsqueda.' : 'Todavía no hay cotizaciones guardadas.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-100 text-gray-700">
              <tr>
                {['Folio', 'Cliente y empresa', 'Fecha', 'Total', 'PDF'].map(label => (
                  <th key={label} scope="col" className="px-4 py-3">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matches.map(quote => {
                const pdf = `/quotes/api/${quote.number}/pdf`
                return (
                  <tr key={quote.number} className="border-t border-gray-200">
                    <th scope="row" className="px-4 py-3 font-semibold">{quote.number}</th>
                    <td className="px-4 py-3">
                      {quote.clientName}
                      {quote.companyName && <div className="text-xs text-gray-600">{quote.companyName}</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDateMX(quote.date)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{mxn(quote.total)}</td>
                    <td className="flex flex-wrap gap-x-3 px-4 py-3">
                      <a href={pdf} target="_blank" rel="noopener" className="text-blue-800 underline" aria-label={`Ver PDF ${quote.number}`}>Ver</a>
                      <a href={`${pdf}?descargar=1`} className="text-blue-800 underline" aria-label={`Descargar PDF ${quote.number}`}>Descargar</a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
