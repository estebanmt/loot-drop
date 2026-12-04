import { IGDB_CREDIT, SITE_NAME } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-4xl font-semibold tracking-tight">{SITE_NAME}</h1>
        <p className="text-muted-foreground">Próximamente</p>
      </main>
      <footer className="p-4 text-center text-sm text-muted-foreground">
        Datos de juegos:{" "}
        <a href={IGDB_CREDIT.url} className="underline underline-offset-4 hover:text-foreground">
          {IGDB_CREDIT.label}
        </a>
      </footer>
    </>
  );
}
