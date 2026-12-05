import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/app-shell";
import { runningQuery } from "@/hooks/running-queries";

/** Every screen behind sign-in and a workspace. */
export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context, location }) => {
    if (!context.viewer.user) throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    if (!context.viewer.workspace) throw redirect({ to: "/onboarding" });
  },
  // What runs now comes with the page, so the dock is there from the start instead of popping in over it.
  loader: ({ context }) => context.queryClient.ensureQueryData(runningQuery()),
  component: AppLayout,
});

function AppLayout() {
  const { viewer } = Route.useRouteContext();
  return (
    <AppShell viewer={viewer}>
      <Outlet />
    </AppShell>
  );
}
