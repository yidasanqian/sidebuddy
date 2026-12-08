export function Scaffold({ label }: { label: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-buddy-500 text-lg font-bold text-white">
          S
        </div>
        <h1 className="text-xl font-semibold">SideBuddy</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </main>
  );
}

