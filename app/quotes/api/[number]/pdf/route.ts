import { getQuotePDF } from '@/lib/quote-archive'

export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const headers = { 'Cache-Control': 'private, no-store' }
  const notFound = () => new Response('Cotización no encontrada.', { status: 404, headers })
  if (!/^[1-9]\d*$/.test(number)) return notFound()

  try {
    const pdf = await getQuotePDF(number)
    if (!pdf) return notFound()
    const disposition = new URL(request.url).searchParams.has('descargar') ? 'attachment' : 'inline'
    return new Response(pdf, {
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="cotizacion-${number}.pdf"`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Error al recuperar una cotización', error)
    return new Response('No se pudo recuperar el PDF. Vuelve a intentarlo.', { status: 503, headers })
  }
}
