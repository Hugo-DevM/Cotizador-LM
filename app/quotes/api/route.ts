import { NextResponse } from 'next/server'
import { z } from 'zod'
import { ArchiveError, saveQuote } from '@/lib/quote-archive'
import { QuoteSchema } from '@/lib/schemas/quote'

export const maxDuration = 60

const submissionSchema = z.object({ quote: QuoteSchema, requestId: z.uuid() })

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'Solicitud no permitida.' }, { status: 403 })
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return NextResponse.json({ error: 'Formato de solicitud inválido.' }, { status: 415 })
  }

  const parsed = submissionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Revisa los datos de la cotización.' }, { status: 422 })
  }

  try {
    const number = await saveQuote(parsed.data.quote, parsed.data.requestId)
    return NextResponse.json({ number })
  } catch (error) {
    if (!(error instanceof ArchiveError)) console.error('Error al guardar la cotización', error)
    return NextResponse.json({
      error: error instanceof ArchiveError ? error.message : 'No se pudo confirmar el guardado. Vuelve a intentarlo.',
    }, { status: 503 })
  }
}
