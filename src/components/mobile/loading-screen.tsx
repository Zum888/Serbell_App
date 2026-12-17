import { Isotipo } from "@/components/mobile/brand";

export function LoadingScreen() {
  return (
    <div className="fade-in grid h-full min-h-[60vh] place-items-center" role="status" aria-label="Cargando" data-testid="loading-screen">
      <Isotipo thinking className="h-5 w-auto" />
    </div>
  );
}
