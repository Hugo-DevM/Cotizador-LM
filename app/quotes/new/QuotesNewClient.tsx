'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'
import { QuoteForm } from '@/components/quotes/QuoteForm'
import { COMPANY } from '@/lib/constants/company'
import { QuoteTemplate } from '@/templates/quote-template'
import type { QuoteFormValues } from '@/types/quote'

const DOC_WIDTH = 700
const button = 'rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50'
const primary = `${button} bg-blue-700 text-white hover:bg-blue-800`

export function QuotesNewClient() {
  const [preview, setPreview] = useState(false)
  const [draft, setDraft] = useState<QuoteFormValues | null>(null)
  const [savedNumber, setSavedNumber] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [requestId, setRequestId] = useState<string | null>(null)
  const [shareFile, setShareFile] = useState<File | null>(null)
  const [showWaInput, setShowWaInput] = useState(false)
  const [waPhone, setWaPhone] = useState('')
  const [sharing, setSharing] = useState(false)
  const previewContainer = useRef<HTMLDivElement>(null)
  const previewDocument = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [height, setHeight] = useState<number>()
  const pdfUrl = savedNumber ? `/quotes/api/${savedNumber}/pdf` : null

  useLayoutEffect(() => {
    const container = previewContainer.current
    const document = previewDocument.current
    if (!preview || !container || !document) return

    function update() {
      if (!container || !document) return
      const ratio = Math.min(1, container.clientWidth / DOC_WIDTH)
      setScale(ratio)
      setHeight(document.offsetHeight * ratio)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    observer.observe(document)
    return () => observer.disconnect()
  }, [preview])

  function previewQuote(quote: QuoteFormValues) {
    setDraft(quote)
    setPreview(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function save() {
    if (!draft || saving || savedNumber) return
    const id = requestId ?? crypto.randomUUID()
    setRequestId(id)
    setSaving(true)
    setSaveError('')
    try {
      const response = await fetch('/quotes/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quote: draft, requestId: id }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || typeof result?.number !== 'string') {
        if (response.status === 422) setRequestId(null)
        setSaveError(result?.error ?? 'No se pudo confirmar el guardado. Vuelve a intentarlo.')
        return
      }
      const number = result.number
      setSavedNumber(number)
      if (typeof navigator.share === 'function') {
        const file = await fetch(`/quotes/api/${number}/pdf`)
          .then(async pdf => pdf.ok
            ? new File([await pdf.blob()], `cotizacion-${number}.pdf`, { type: 'application/pdf' })
            : null)
          .catch(() => null)
        setShareFile(file)
      }
    } catch {
      setSaveError('No se pudo confirmar el guardado. Vuelve a intentarlo.')
    } finally {
      setSaving(false)
    }
  }

  async function share() {
    if (!savedNumber) return
    if (!shareFile || typeof navigator.share !== 'function' || !navigator.canShare?.({ files: [shareFile] })) {
      setShowWaInput(true)
      return
    }

    setSharing(true)
    try {
      await navigator.share({
        files: [shareFile],
        title: `Cotización ${savedNumber}`,
        text: `Cotización N° ${savedNumber} — ${COMPANY.name}`,
      })
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setShowWaInput(true)
    } finally {
      setSharing(false)
    }
  }

  function newQuote() {
    setRequestId(null)
    setSavedNumber(null)
    setSaveError('')
    setDraft(null)
    setShareFile(null)
    setShowWaInput(false)
    setWaPhone('')
    setPreview(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (preview && draft) {
    return (
      <div className="min-h-screen bg-gray-200">
        <header className="sticky top-0 z-10 border-b border-gray-200 bg-white shadow-sm print:hidden">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-3">
            {!requestId && (
              <button type="button" onClick={() => setPreview(false)} className={`${button} text-gray-700 hover:bg-gray-100`}>
                Editar
              </button>
            )}
            <Link href="/quotes/history" className={`${button} mr-auto text-blue-800 hover:bg-blue-50`}>Historial</Link>
            {pdfUrl ? (
              <>
                <button type="button" onClick={share} disabled={saving || sharing}
                  className={`${button} bg-green-700 text-white hover:bg-green-800`}>
                  WhatsApp
                </button>
                <a href={`${pdfUrl}?descargar=1`} className={primary}>Descargar PDF</a>
              </>
            ) : (
              <button type="button" onClick={save} disabled={saving} className={primary}>
                {saving ? 'Guardando…' : saveError ? 'Reintentar guardado' : 'Guardar cotización'}
              </button>
            )}
          </div>
          {saveError && <p role="alert" className="mx-auto max-w-4xl px-4 pb-3 text-sm text-red-700">{saveError}</p>}
          {savedNumber && <p role="status" className="mx-auto max-w-4xl px-4 pb-3 text-sm text-green-700">Cotización {savedNumber} guardada en el historial.</p>}
          {showWaInput && (
            <form className="mx-auto max-w-4xl px-4 pb-3" onSubmit={event => {
              event.preventDefault()
              const phone = waPhone.replace(/\D/g, '')
              if (!phone) return
              const message = encodeURIComponent(`Cotización N° ${savedNumber} — ${COMPANY.name}`)
              window.open(`https://wa.me/${phone}?text=${message}`, '_blank', 'noopener,noreferrer')
              setShowWaInput(false)
              setWaPhone('')
            }}>
              <p className="mb-2 text-sm text-gray-600">Descarga el PDF y adjúntalo en WhatsApp.</p>
              <div className="flex flex-wrap items-center gap-2">
                <input type="tel" required value={waPhone} onChange={event => setWaPhone(event.target.value)}
                  aria-label="Número de WhatsApp con código de país" placeholder="52 322 117 7653"
                  className="min-w-36 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                <button className={primary}>Abrir WhatsApp</button>
                <button type="button" onClick={() => setShowWaInput(false)} className={button}>Cerrar</button>
              </div>
            </form>
          )}
        </header>

        <main className="mx-auto max-w-4xl px-4 py-6">
          <div ref={previewContainer} className="overflow-hidden bg-white shadow-lg" style={{ height }}>
            <div ref={previewDocument} style={{ transformOrigin: 'top left', transform: `scale(${scale})`, width: DOC_WIDTH, padding: 24 }}>
              <QuoteTemplate data={{ ...draft, number: savedNumber ?? draft.number }} />
            </div>
          </div>
          {savedNumber && (
            <button type="button" onClick={newQuote} disabled={saving || sharing}
              className="mt-4 w-full rounded-xl bg-green-700 py-4 font-bold text-white hover:bg-green-800 disabled:opacity-50 print:hidden">
              Nueva cotización
            </button>
          )}
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="sticky top-0 z-10 bg-blue-900 px-5 py-4 text-white shadow-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Cotizador — {COMPANY.name}</h1>
            <p className="mt-0.5 text-xs text-blue-200">Revisa la vista previa y guarda para obtener el folio.</p>
          </div>
          <Link href="/quotes/history" className="text-sm font-semibold underline">Historial</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5">
        <QuoteForm onSubmit={previewQuote} defaultValues={draft ?? undefined} />
      </main>
    </div>
  )
}
