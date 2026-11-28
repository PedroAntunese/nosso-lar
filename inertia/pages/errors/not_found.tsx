import { Head, Link } from '@inertiajs/react'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center bg-canvas px-8 text-center">
      <Head title="Página não encontrada" />
      <p className="bg-brand bg-clip-text text-6xl font-bold text-transparent">404</p>
      <h1 className="mt-4 text-lg font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-sm text-muted">Esse endereço não existe no Nosso Lar.</p>
      <Link href="/" className="mt-8 rounded-full bg-brand px-6 py-3 text-sm font-semibold">
        Voltar ao painel
      </Link>
    </div>
  )
}
